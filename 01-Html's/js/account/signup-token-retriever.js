
"use strict";

import {
    TOKEN_RAW_URL,
    TOKEN_ENVELOPE_VERSION,
    TOKEN_ALGORITHM,
    TOKEN_KDF,
    TOKEN_KDF_ITERATIONS,
    TOKEN_DATABASE_NAME,
    TOKEN_DATABASE_VERSION,
    TOKEN_DATABASE_STORE,
    TOKEN_DATABASE_KEY
} from "./signup-config.js";

/* =====================================================
   01. BASE64 DECODING
===================================================== */

function decodeBase64(value) {
    if (typeof value !== "string" || !value) {
        throw new Error("Invalid encrypted data.");
    }

    const binary = atob(value);

    return Uint8Array.from(
        binary,
        character => character.charCodeAt(0)
    );
}

/* =====================================================
   02. FETCH ENCRYPTED TOKEN FILE
===================================================== */

async function loadEncryptedTokenFile() {
    const response = await fetch(TOKEN_RAW_URL, {
        method: "GET",
        cache: "no-store"
    });

    if (!response.ok) {
        throw new Error(
            `GitHub token file retrieval failed: HTTP ${response.status}`
        );
    }

    const data = await response.json();

    if (
        data.version !== TOKEN_ENVELOPE_VERSION ||
        data.algorithm !== TOKEN_ALGORITHM ||
        data.kdf !== TOKEN_KDF ||
        data.iterations !== TOKEN_KDF_ITERATIONS
    ) {
        throw new Error(
            "GitHub token file has an unsupported encryption format."
        );
    }

    if (
        !data.encryptedPassword ||
        !data.encryptedKey ||
        !data.encryptedToken
    ) {
        throw new Error(
            "GitHub token file is missing required encrypted fields."
        );
    }

    return data;
}

/* =====================================================
   03. OPEN INDEXEDDB
===================================================== */

function openEncryptionDatabase() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(
            TOKEN_DATABASE_NAME,
            TOKEN_DATABASE_VERSION
        );

        request.onsuccess = () => {
            resolve(request.result);
        };

        request.onerror = () => {
            reject(
                new Error(
                    "Could not open the GitHub encryption database."
                )
            );
        };

        request.onupgradeneeded = () => {
            const database = request.result;

            if (
                !database.objectStoreNames.contains(
                    TOKEN_DATABASE_STORE
                )
            ) {
                database.createObjectStore(
                    TOKEN_DATABASE_STORE
                );
            }
        };
    });
}

/* =====================================================
   04. RETRIEVE DEVICE KEY
===================================================== */

async function retrieveDeviceKey() {
    const database = await openEncryptionDatabase();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(
            TOKEN_DATABASE_STORE,
            "readonly"
        );

        const store = transaction.objectStore(
            TOKEN_DATABASE_STORE
        );

        const request = store.get(TOKEN_DATABASE_KEY);

        request.onsuccess = () => {
            database.close();

            if (!request.result) {
                reject(
                    new Error(
                        "GitHub device encryption key was not found."
                    )
                );

                return;
            }

            resolve(request.result);
        };

        request.onerror = () => {
            database.close();

            reject(
                new Error(
                    "Could not retrieve the GitHub device key."
                )
            );
        };
    });
}

/* =====================================================
   05. AES-GCM DECRYPTION
===================================================== */

async function decryptAES(
    encryptedData,
    key
) {
    if (
        !encryptedData ||
        !encryptedData.iv ||
        !encryptedData.ciphertext
    ) {
        throw new Error(
            "Invalid encrypted data structure."
        );
    }

    const iv = decodeBase64(encryptedData.iv);

    const ciphertext = decodeBase64(
        encryptedData.ciphertext
    );

    const decrypted = await crypto.subtle.decrypt(
        {
            name: "AES-GCM",
            iv
        },
        key,
        ciphertext
    );

    return new Uint8Array(decrypted);
}

/* =====================================================
   06. DECRYPT STORED DEVICE PASSWORD
===================================================== */

async function decryptStoredPassword(
    encryptedPassword,
    deviceKey
) {
    const decrypted = await decryptAES(
        encryptedPassword,
        deviceKey
    );

    return new TextDecoder().decode(decrypted);
}

/* =====================================================
   07. DERIVE PASSWORD KEY
===================================================== */

async function derivePasswordKey(
    password,
    salt
) {
    const passwordBytes = new TextEncoder().encode(
        password
    );

    const passwordMaterial =
        await crypto.subtle.importKey(
            "raw",
            passwordBytes,
            "PBKDF2",
            false,
            ["deriveKey"]
        );

    return crypto.subtle.deriveKey(
        {
            name: "PBKDF2",
            salt,
            iterations: TOKEN_KDF_ITERATIONS,
            hash: "SHA-256"
        },
        passwordMaterial,
        {
            name: "AES-GCM",
            length: 256
        },
        false,
        ["decrypt"]
    );
}

/* =====================================================
   08. DECRYPT STORED AES KEY
===================================================== */

async function decryptStoredAESKey(
    encryptedKey,
    password
) {
    if (!encryptedKey.salt) {
        throw new Error(
            "Encrypted GitHub key is missing its salt."
        );
    }

    const salt = decodeBase64(
        encryptedKey.salt
    );

    const derivedKey = await derivePasswordKey(
        password,
        salt
    );

    return decryptAES(
        encryptedKey,
        derivedKey
    );
}

/* =====================================================
   09. IMPORT TOKEN AES KEY
===================================================== */

async function importTokenKey(rawKey) {
    return crypto.subtle.importKey(
        "raw",
        rawKey,
        {
            name: "AES-GCM"
        },
        false,
        ["decrypt"]
    );
}

/* =====================================================
   10. DECRYPT GITHUB TOKEN
===================================================== */

async function decryptGitHubToken(
    encryptedToken,
    tokenKey
) {
    const decrypted = await decryptAES(
        encryptedToken,
        tokenKey
    );

    const token = new TextDecoder().decode(
        decrypted
    ).trim();

    if (!token) {
        throw new Error(
            "The decrypted GitHub token is empty."
        );
    }

    return token;
}

/* =====================================================
   11. PUBLIC TOKEN RETRIEVER
===================================================== */

let cachedGitHubToken = null;

export async function requestGitHubToken() {
    if (cachedGitHubToken) {
        return cachedGitHubToken;
    }

    if (!globalThis.crypto?.subtle) {
        throw new Error(
            "Web Crypto API is unavailable. Use HTTPS or localhost."
        );
    }

    const encryptedFile =
        await loadEncryptedTokenFile();

    const deviceKey =
        await retrieveDeviceKey();

    const password =
        await decryptStoredPassword(
            encryptedFile.encryptedPassword,
            deviceKey
        );

    const rawTokenKey =
        await decryptStoredAESKey(
            encryptedFile.encryptedKey,
            password
        );

    const tokenKey =
        await importTokenKey(rawTokenKey);

    const token =
        await decryptGitHubToken(
            encryptedFile.encryptedToken,
            tokenKey
        );

    cachedGitHubToken = token;

    return token;
}

/* =====================================================
   12. CLEAR TOKEN CACHE
===================================================== */

export function clearGitHubTokenCache() {
    cachedGitHubToken = null;
}
