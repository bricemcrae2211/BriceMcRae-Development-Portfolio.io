
"use strict";

/*
 * PASSWORD ENCRYPTION
 *

 *
 * Encryption key is derived from the GitHub access token.
 *
 * Format:
 * v1$salt$iv$ciphertext
 */

const ENVELOPE_VERSION = "v1";
const KDF_ITERATIONS = 310000;
const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const KEY_LENGTH = 256;

/* =====================================================
   01. BASE64 HELPERS
===================================================== */

function encodeBase64(bytes) {
    let binary = "";

    for (const byte of bytes) {
        binary += String.fromCharCode(byte);
    }

    return btoa(binary);
}

function decodeBase64(value) {
    const binary = atob(value);

    return Uint8Array.from(
        binary,
        character => character.charCodeAt(0)
    );
}

/* =====================================================
   02. VALIDATE GITHUB TOKEN
===================================================== */

function validateGitHubToken(token) {
    if (
        typeof token !== "string" ||
        !token.trim()
    ) {
        throw new Error(
            "GitHub access token is required for password encryption."
        );
    }

    return token;
}

/* =====================================================
   03. DERIVE ENCRYPTION KEY
===================================================== */

async function deriveEncryptionKey(token, salt) {
    validateGitHubToken(token);

    if (!globalThis.crypto?.subtle) {
        throw new Error(
            "Web Crypto is unavailable. Use HTTPS or localhost."
        );
    }

    const material = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(token),
        "PBKDF2",
        false,
        ["deriveKey"]
    );

    return crypto.subtle.deriveKey(
        {
            name: "PBKDF2",
            salt,
            iterations: KDF_ITERATIONS,
            hash: "SHA-256"
        },
        material,
        {
            name: "AES-GCM",
            length: KEY_LENGTH
        },
        false,
        ["encrypt", "decrypt"]
    );
}

/* =====================================================
   04. CHECK ENCRYPTED FORMAT
===================================================== */

export function isEncryptedPassword(value) {
    if (typeof value !== "string") {
        return false;
    }

    const parts = value.split("$");

    if (
        parts.length !== 4 ||
        parts[0] !== ENVELOPE_VERSION
    ) {
        return false;
    }

    try {
        const salt = decodeBase64(parts[1]);
        const iv = decodeBase64(parts[2]);
        const ciphertext = decodeBase64(parts[3]);

        return (
            salt.length === SALT_LENGTH &&
            iv.length === IV_LENGTH &&
            ciphertext.length >= 16
        );

    } catch {
        return false;
    }
}

/* =====================================================
   05. ENCRYPT PASSWORD
===================================================== */

export async function encryptPassword(
    password,
    githubToken
) {
    validateGitHubToken(githubToken);

    if (
        typeof password !== "string" ||
        password.length === 0
    ) {
        throw new Error(
            "Cannot encrypt an empty password."
        );
    }

    const salt = crypto.getRandomValues(
        new Uint8Array(SALT_LENGTH)
    );

    const iv = crypto.getRandomValues(
        new Uint8Array(IV_LENGTH)
    );

    const key = await deriveEncryptionKey(
        githubToken,
        salt
    );

    const encrypted = await crypto.subtle.encrypt(
        {
            name: "AES-GCM",
            iv
        },
        key,
        new TextEncoder().encode(password)
    );

    return [
        ENVELOPE_VERSION,
        encodeBase64(salt),
        encodeBase64(iv),
        encodeBase64(new Uint8Array(encrypted))
    ].join("$");
}

/* =====================================================
   06. DECRYPT PASSWORD
===================================================== */

export async function decryptPassword(
    encryptedPassword,
    githubToken
) {
    validateGitHubToken(githubToken);

    if (!isEncryptedPassword(encryptedPassword)) {
        throw new Error(
            "Password is not in the supported encrypted format."
        );
    }

    const parts = encryptedPassword.split("$");

    const salt = decodeBase64(parts[1]);
    const iv = decodeBase64(parts[2]);
    const ciphertext = decodeBase64(parts[3]);

    const key = await deriveEncryptionKey(
        githubToken,
        salt
    );

    try {
        const decrypted = await crypto.subtle.decrypt(
            {
                name: "AES-GCM",
                iv
            },
            key,
            ciphertext
        );

        return new TextDecoder().decode(decrypted);

    } catch {
        throw new Error(
            "Password decryption failed. The GitHub token may have changed, or the encrypted data may be damaged."
        );
    }
}
