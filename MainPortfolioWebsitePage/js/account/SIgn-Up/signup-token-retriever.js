
"use strict";

/* =====================================================
   01. LOCAL FILE CONFIGURATION
===================================================== */

const FILE_URL = new URL(
    "../../../../ENCdata/github-token.enc",
    import.meta.url
);

const FILE_PATH = "ENCdata/github-token.enc";

const STORAGE_VERSION = 3;
const STORAGE_ALGORITHM = "AES-256-GCM";

const KEY_LENGTH = 32;
const IV_LENGTH = 12;
const GCM_TAG_LENGTH = 16;


/* =====================================================
   02. BASE64 DECODING
===================================================== */

function decodeBase64(value) {

    if (
        typeof value !== "string" ||
        !value ||
        value.length % 4 !== 0 ||
        !/^[A-Za-z0-9+/]*={0,2}$/.test(value)
    ) {
        throw new Error(
            "Encrypted token file contains invalid Base64 data."
        );
    }

    const binary = atob(value);

    const bytes = new Uint8Array(binary.length);

    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }

    return bytes;
}


/* =====================================================
   03. VALIDATE ENCRYPTED STORAGE
===================================================== */

function validateStorage(storage) {

    if (
        !storage ||
        typeof storage !== "object" ||
        Array.isArray(storage)
    ) {
        throw new Error(
            "Encrypted GitHub storage is not a valid object."
        );
    }

    if (storage.version !== STORAGE_VERSION) {
        throw new Error(
            `Unsupported token storage version: ${storage.version}`
        );
    }

    if (storage.algorithm !== STORAGE_ALGORITHM) {
        throw new Error(
            "Unsupported token encryption algorithm."
        );
    }

    if (storage.filePath !== FILE_PATH) {
        throw new Error(
            "Encrypted token file path does not match configuration."
        );
    }

    if (
        !storage.recoveryKey ||
        storage.recoveryKey.algorithm !== "AES-256" ||
        storage.recoveryKey.encoding !== "base64"
    ) {
        throw new Error(
            "Encrypted token recovery key is missing or invalid."
        );
    }

    if (
        !storage.encryptedToken ||
        storage.encryptedToken.algorithm !== STORAGE_ALGORITHM
    ) {
        throw new Error(
            "Encrypted GitHub token is missing or invalid."
        );
    }

    const key = decodeBase64(
        storage.recoveryKey.key
    );

    const iv = decodeBase64(
        storage.encryptedToken.iv
    );

    const ciphertext = decodeBase64(
        storage.encryptedToken.ciphertext
    );

    if (key.length !== KEY_LENGTH) {
        throw new Error(
            "Recovery key must contain exactly 32 bytes."
        );
    }

    if (iv.length !== IV_LENGTH) {
        throw new Error(
            "AES-GCM initialization vector must contain 12 bytes."
        );
    }

    if (ciphertext.length <= GCM_TAG_LENGTH) {
        throw new Error(
            "Encrypted token data is incomplete."
        );
    }

    return true;
}


/* =====================================================
   04. READ LOCAL ENCRYPTED TOKEN FILE
===================================================== */

async function readEncryptedTokenFile() {

    let response;

    try {

        response = await fetch(
            FILE_URL,
            {
                method: "GET",
                cache: "no-store"
            }
        );

    } catch (error) {

        throw new Error(
            "Could not read the local encrypted token file. " +
            "Check the file path and local server configuration. " +
            error.message
        );

    }

    if (!response.ok) {

        throw new Error(
            `Could not read ${FILE_PATH}. HTTP ${response.status}. ` +
            "Check that the file exists at the configured location."
        );

    }

    let storage;

    try {

        storage = await response.json();

    } catch {

        throw new Error(
            "The local encrypted token file contains invalid JSON."
        );

    }

    return storage;
}


/* =====================================================
   05. DECRYPT GITHUB TOKEN
===================================================== */

async function decryptGitHubToken(storage) {

    validateStorage(storage);

    if (!globalThis.crypto?.subtle) {
        throw new Error(
            "Web Crypto is unavailable. Use HTTPS or localhost."
        );
    }

    const rawKey = decodeBase64(
        storage.recoveryKey.key
    );

    const iv = decodeBase64(
        storage.encryptedToken.iv
    );

    const ciphertext = decodeBase64(
        storage.encryptedToken.ciphertext
    );

    const encryptionKey = await crypto.subtle.importKey(
        "raw",
        rawKey,
        {
            name: "AES-GCM"
        },
        false,
        ["decrypt"]
    );

    let decryptedBytes;

    try {

        decryptedBytes = await crypto.subtle.decrypt(
            {
                name: "AES-GCM",
                iv,
                tagLength: 128
            },
            encryptionKey,
            ciphertext
        );

    } catch {

        throw new Error(
            "GitHub token decryption failed. " +
            "The recovery key, IV, or encrypted data may be incorrect."
        );

    }

    const token = new TextDecoder(
        "utf-8",
        { fatal: true }
    ).decode(decryptedBytes);

    if (!token.trim()) {
        throw new Error(
            "Decrypted GitHub token is empty."
        );
    }

    return token.trim();
}


/* =====================================================
   06. REQUEST / RETRIEVE GITHUB TOKEN
===================================================== */

let cachedGitHubToken = null;

export async function requestGitHubToken() {

    if (cachedGitHubToken) {
        return cachedGitHubToken;
    }

    const storage = await readEncryptedTokenFile();

    const token = await decryptGitHubToken(storage);

    cachedGitHubToken = token;

    return token;
}


/* =====================================================
   07. CLEAR RETRIEVED TOKEN
===================================================== */

export function clearGitHubToken() {

    cachedGitHubToken = null;

}


/* =====================================================
   08. TEST TOKEN RETRIEVAL
===================================================== */

export async function verifyTokenRetrieval() {

    const token = await requestGitHubToken();

    return {

        success: true,

        tokenRetrieved: true,

        tokenLength: token.length,

        storageFile: FILE_PATH,

        encryption: STORAGE_ALGORITHM,

        storageVersion: STORAGE_VERSION

    };

}
