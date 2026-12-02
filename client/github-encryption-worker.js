
"use strict";

/* =====================================================
   GITHUB ENCRYPTION WORKER

   PRIVATE BACKEND

   RESPONSIBILITIES:
   - Authenticate with GitHub using a Worker secret.
   - Check repository connectivity.
   - Read encrypted credential storage.
   - Encrypt GitHub credentials using AES-256-GCM.
   - Decrypt and verify storage privately.
   - Create or repair encrypted storage.
   - Protect administrative operations with Cloudflare Access.

   REQUIRED WORKER SECRETS:
   - GITHUB_TOKEN
   - STORAGE_ENCRYPTION_KEY

   REQUIRED WORKER VARIABLES:
   - SITE_ORIGIN
   - CF_ACCESS_TEAM_DOMAIN
   - CF_ACCESS_AUD

   OPTIONAL WORKER VARIABLE:
   - ADMIN_EMAIL
===================================================== */


/* =====================================================
   01. CONFIGURATION
===================================================== */

const OWNER = "bricemcrae2211";

const REPOSITORY =
    "BriceMcRae-Development-Portfolio.io";

const BRANCH = "main";

const DATA_FOLDER = "4ENCdata";

const FILE_NAME = "github-token.enc";

const FILE_PATH =
    DATA_FOLDER + "/" + FILE_NAME;

const API =
    "https://api.github.com/repos/" +
    OWNER + "/" + REPOSITORY;

const FILE_API =
    API + "/contents/" + FILE_PATH;

const STORAGE_FORMAT =
    "github-token-worker-storage";

const STORAGE_VERSION = 2;

const ENCRYPTION_ALGORITHM =
    "AES-256-GCM";

const IV_LENGTH = 12;

const GCM_TAG_LENGTH = 128;

const MAX_FILE_SIZE = 100000;

const GITHUB_API_VERSION = "2022-11-28";


/* =====================================================
   02. RESPONSE HELPERS
===================================================== */

function jsonResponse(data, status, headers) {

    return new Response(
        JSON.stringify(data),
        {
            status: status || 200,
            headers: Object.assign(
                {
                    "Content-Type":
                        "application/json; charset=utf-8",

                    "Cache-Control":
                        "no-store, no-cache, must-revalidate",

                    "Pragma": "no-cache",

                    "X-Content-Type-Options": "nosniff",

                    "Referrer-Policy": "no-referrer"
                },
                headers || {}
            )
        }
    );
}


function errorResponse(message, status) {

    return jsonResponse(
        {
            success: false,
            message: message
        },
        status || 500
    );
}


/* =====================================================
   03. ORIGIN VALIDATION
===================================================== */

function getAllowedOrigin(env) {

    if (!env.SITE_ORIGIN) {
        return null;
    }

    try {

        const configured =
            new URL(env.SITE_ORIGIN);

        return configured.origin;

    }
    catch (error) {

        return null;

    }
}


function validateOrigin(request, env) {

    const allowedOrigin =
        getAllowedOrigin(env);

    const requestOrigin =
        request.headers.get("Origin");

    if (!allowedOrigin || !requestOrigin) {
        return false;
    }

    return requestOrigin === allowedOrigin;
}


function corsHeaders(request, env) {

    const allowedOrigin =
        getAllowedOrigin(env);

    const requestOrigin =
        request.headers.get("Origin");

    if (
        !allowedOrigin ||
        requestOrigin !== allowedOrigin
    ) {
        return {};
    }

    return {
        "Access-Control-Allow-Origin":
            allowedOrigin,

        "Access-Control-Allow-Credentials":
            "true",

        "Access-Control-Allow-Methods":
            "GET, POST, OPTIONS",

        "Access-Control-Allow-Headers":
            "Content-Type, Accept",

        "Access-Control-Max-Age":
            "86400",

        "Vary": "Origin"
    };
}


/* =====================================================
   04. BASE64 HELPERS
===================================================== */

function bytesToBase64(bytes) {

    let binary = "";

    const chunkSize = 0x8000;

    for (
        let offset = 0;
        offset < bytes.length;
        offset += chunkSize
    ) {

        const chunk =
            bytes.subarray(
                offset,
                Math.min(
                    offset + chunkSize,
                    bytes.length
                )
            );

        binary += String.fromCharCode(...chunk);

    }

    return btoa(binary);
}


function base64ToBytes(value) {

    if (
        typeof value !== "string" ||
        value.length === 0
    ) {
        throw new Error("Invalid Base64 value.");
    }

    const normalized =
        value.replace(/\s/g, "");

    const binary =
        atob(normalized);

    const bytes =
        new Uint8Array(binary.length);

    for (
        let index = 0;
        index < binary.length;
        index++
    ) {

        bytes[index] =
            binary.charCodeAt(index);

    }

    return bytes;
}


function base64UrlToBytes(value) {

    const normalized =
        value
            .replace(/-/g, "+")
            .replace(/_/g, "/");

    const padded =
        normalized +
        "=".repeat(
            (4 - normalized.length % 4) % 4
        );

    return base64ToBytes(padded);
}


/* =====================================================
   05. TEXT HELPERS
===================================================== */

function encodeText(value) {

    return new TextEncoder().encode(value);
}


function decodeText(value) {

    return new TextDecoder(
        "utf-8",
        { fatal: true }
    ).decode(value);
}


/* =====================================================
   06. GITHUB HEADERS
===================================================== */

function getGitHubHeaders(env) {

    if (!env.GITHUB_TOKEN) {

        throw new Error(
            "GitHub Worker secret is not configured."
        );

    }

    return {
        "Authorization":
            "Bearer " + env.GITHUB_TOKEN,

        "Accept":
            "application/vnd.github+json",

        "X-GitHub-Api-Version":
            GITHUB_API_VERSION,

        "User-Agent":
            "Private-GitHub-Encryption-Worker"
    };
}


/* =====================================================
   07. GITHUB REQUEST
===================================================== */

async function githubRequest(
    url,
    env,
    options
) {

    const response = await fetch(
        url,
        Object.assign(
            {
                method: "GET",
                headers: getGitHubHeaders(env)
            },
            options || {}
        )
    );

    if (!response.ok) {

        const status = response.status;

        if (status === 401) {
            throw new Error(
                "GitHub rejected the configured token."
            );
        }

        if (status === 403) {
            throw new Error(
                "GitHub denied access to the repository."
            );
        }

        if (status === 404) {
            throw new Error(
                "GitHub repository or file was not found."
            );
        }

        throw new Error(
            "GitHub API request failed with HTTP " +
            status + "."
        );

    }

    return response;

}


/* =====================================================
   08. CHECK REPOSITORY
===================================================== */

async function checkRepository(env) {

    const response = await githubRequest(
        API,
        env
    );

    const repository =
        await response.json();

    return {
        connected: true,
        private: repository.private === true,
        fullName: repository.full_name || null
    };
}


/* =====================================================
   09. READ STORAGE FILE
===================================================== */

async function readStorageFile(env) {

    const response = await fetch(
        FILE_API +
        "?ref=" +
        encodeURIComponent(BRANCH),
        {
            method: "GET",
            headers: getGitHubHeaders(env)
        }
    );

    if (response.status === 404) {
        return null;
    }

    if (!response.ok) {

        throw new Error(
            "Unable to read the GitHub storage file. HTTP " +
            response.status + "."
        );

    }

    const file =
        await response.json();

    if (
        !file ||
        typeof file.content !== "string"
    ) {
        throw new Error(
            "GitHub returned an invalid storage file."
        );
    }

    const bytes =
        base64ToBytes(file.content);

    if (bytes.length > MAX_FILE_SIZE) {
        throw new Error(
            "Storage file exceeds the allowed size."
        );
    }

    const content =
        decodeText(bytes);

    let data;

    try {
        data = JSON.parse(content);
    }
    catch (error) {
        throw new Error(
            "Storage file does not contain valid JSON."
        );
    }

    return {
        sha: file.sha || null,
        data: data
    };
}


/* =====================================================
   10. GET STORAGE ENCRYPTION KEY
===================================================== */

async function getStorageEncryptionKey(env) {

    if (!env.STORAGE_ENCRYPTION_KEY) {

        throw new Error(
            "Storage encryption secret is not configured."
        );

    }

    const rawKey =
        base64ToBytes(
            env.STORAGE_ENCRYPTION_KEY
        );

    if (rawKey.length !== 32) {

        throw new Error(
            "Storage encryption key must contain exactly 32 bytes."
        );

    }

    return crypto.subtle.importKey(
        "raw",
        rawKey,
        {
            name: "AES-GCM"
        },
        false,
        [
            "encrypt",
            "decrypt"
        ]
    );

}


/* =====================================================
   11. ENCRYPT GITHUB TOKEN
===================================================== */

async function encryptGitHubToken(env) {

    const key =
        await getStorageEncryptionKey(env);

    const iv =
        crypto.getRandomValues(
            new Uint8Array(IV_LENGTH)
        );

    const plaintext =
        encodeText(env.GITHUB_TOKEN);

    const encrypted =
        await crypto.subtle.encrypt(
            {
                name: "AES-GCM",
                iv: iv,
                tagLength: GCM_TAG_LENGTH
            },
            key,
            plaintext
        );

    return {
        format: STORAGE_FORMAT,
        version: STORAGE_VERSION,
        algorithm: ENCRYPTION_ALGORITHM,
        repository: OWNER + "/" + REPOSITORY,
        createdAt: new Date().toISOString(),
        iv: bytesToBase64(iv),
        ciphertext: bytesToBase64(
            new Uint8Array(encrypted)
        )
    };

}


/* =====================================================
   12. CONSTANT-TIME STRING COMPARISON
===================================================== */

function constantTimeEqual(first, second) {

    const a = encodeText(first);
    const b = encodeText(second);

    let difference =
        a.length ^ b.length;

    const maximum =
        Math.max(a.length, b.length);

    for (
        let index = 0;
        index < maximum;
        index++
    ) {

        const left =
            index < a.length
                ? a[index]
                : 0;

        const right =
            index < b.length
                ? b[index]
                : 0;

        difference |= left ^ right;

    }

    return difference === 0;
}


/* =====================================================
   13. VALIDATE AND DECRYPT STORAGE
===================================================== */

async function verifyStorageDocument(
    document,
    env
) {

    if (
        !document ||
        typeof document !== "object"
    ) {
        return false;
    }

    if (
        document.format !== STORAGE_FORMAT ||
        document.version !== STORAGE_VERSION ||
        document.algorithm !== ENCRYPTION_ALGORITHM ||
        document.repository !==
            OWNER + "/" + REPOSITORY
    ) {
        return false;
    }

    if (
        typeof document.iv !== "string" ||
        typeof document.ciphertext !== "string"
    ) {
        return false;
    }

    let iv;
    let ciphertext;

    try {

        iv = base64ToBytes(document.iv);

        ciphertext =
            base64ToBytes(document.ciphertext);

    }
    catch (error) {

        return false;

    }

    if (
        iv.length !== IV_LENGTH ||
        ciphertext.length <= 16
    ) {
        return false;
    }

    try {

        const key =
            await getStorageEncryptionKey(env);

        const decrypted =
            await crypto.subtle.decrypt(
                {
                    name: "AES-GCM",
                    iv: iv,
                    tagLength: GCM_TAG_LENGTH
                },
                key,
                ciphertext
            );

        const storedToken =
            decodeText(
                new Uint8Array(decrypted)
            );

        return constantTimeEqual(
            storedToken,
            env.GITHUB_TOKEN
        );

    }
    catch (error) {

        return false;

    }

}


/* =====================================================
   14. CHECK STORAGE STATUS
===================================================== */

async function checkStorageStatus(env) {

    const repository =
        await checkRepository(env);

    const file =
        await readStorageFile(env);

    if (!file) {

        return {
            success: true,
            repositoryConnected: true,
            fileExists: false,
            storageValid: false,
            reason: "storage_file_missing",
            format: null
        };

    }

    const storageValid =
        await verifyStorageDocument(
            file.data,
            env
        );

    if (storageValid) {

        return {
            success: true,
            repositoryConnected: true,
            fileExists: true,
            storageValid: true,
            reason: "storage_valid",
            format: STORAGE_FORMAT
        };

    }

    const legacy =
        file.data &&
        (
            typeof file.data.encryptedPassword === "string" ||
            typeof file.data.encryptedKey === "string" ||
            typeof file.data.encryptedToken === "string"
        );

    return {
        success: true,
        repositoryConnected: true,
        fileExists: true,
        storageValid: false,
        reason: legacy
            ? "legacy_format_requires_migration"
            : "storage_invalid",
        format: legacy
            ? "legacy"
            : null
    };

}


/* =====================================================
   15. SAVE STORAGE FILE
===================================================== */

async function saveStorageFile(
    document,
    existingSha,
    env
) {

    const content =
        JSON.stringify(
            document,
            null,
            4
        );

    const encodedContent =
        bytesToBase64(
            encodeText(content)
        );

    const body = {
        message:
            "Create or repair private GitHub credential storage",

        content: encodedContent,

        branch: BRANCH
    };

    if (existingSha) {
        body.sha = existingSha;
    }

    const response = await fetch(
        FILE_API,
        {
            method: "PUT",

            headers: Object.assign(
                getGitHubHeaders(env),
                {
                    "Content-Type":
                        "application/json"
                }
            ),

            body: JSON.stringify(body)
        }
    );

    if (!response.ok) {

        throw new Error(
            "GitHub could not save the encrypted storage file. HTTP " +
            response.status + "."
        );

    }

    const result =
        await response.json();

    return {
        saved: true,
        sha: result.content
            ? result.content.sha
            : null
    };

}


/* =====================================================
   16. REPAIR STORAGE
===================================================== */

async function repairStorage(env) {

    await checkRepository(env);

    const existing =
        await readStorageFile(env);

    const encryptedDocument =
        await encryptGitHubToken(env);

    await saveStorageFile(
        encryptedDocument,
        existing ? existing.sha : null,
        env
    );

    const verifiedFile =
        await readStorageFile(env);

    if (!verifiedFile) {

        throw new Error(
            "The saved storage file could not be found."
        );

    }

    const verified =
        await verifyStorageDocument(
            verifiedFile.data,
            env
        );

    if (!verified) {

        throw new Error(
            "The saved encrypted storage file failed verification."
        );

    }

    return {
        success: true,
        repositoryConnected: true,
        fileExists: true,
        storageValid: true,
        reason: "storage_repaired",
        format: STORAGE_FORMAT
    };

}


/* =====================================================
   17. CLOUDFLARE ACCESS JWT DECODING
===================================================== */

function decodeJwtPart(part) {

    const bytes =
        base64UrlToBytes(part);

    return JSON.parse(
        decodeText(bytes)
    );

}


/* =====================================================
   18. GET ACCESS SIGNING KEYS
===================================================== */

async function getAccessSigningKeys(env) {

    if (!env.CF_ACCESS_TEAM_DOMAIN) {

        throw new Error(
            "Cloudflare Access team domain is not configured."
        );

    }

    const domain =
        env.CF_ACCESS_TEAM_DOMAIN
            .replace(/^https?:\/\//i, "")
            .replace(/\/+$/, "");

    const url =
        "https://" +
        domain +
        "/cdn-cgi/access/certs";

    const response =
        await fetch(url, {
            method: "GET",
            headers: {
                "Accept": "application/json"
            }
        });

    if (!response.ok) {

        throw new Error(
            "Unable to retrieve Cloudflare Access signing keys."
        );

    }

    const result =
        await response.json();

    if (
        !result ||
        !Array.isArray(result.public_certs)
    ) {
        throw new Error(
            "Cloudflare Access returned invalid signing keys."
        );
    }

    return result.public_certs;

}


/* =====================================================
   19. VERIFY CLOUDFLARE ACCESS JWT
===================================================== */

async function verifyAccessToken(request, env) {

    const token =
        request.headers.get(
            "Cf-Access-Jwt-Assertion"
        );

    if (!token) {
        return false;
    }

    if (
        !env.CF_ACCESS_TEAM_DOMAIN ||
        !env.CF_ACCESS_AUD
    ) {
        return false;
    }

    const parts =
        token.split(".");

    if (parts.length !== 3) {
        return false;
    }

    let header;
    let payload;

    try {

        header =
            decodeJwtPart(parts[0]);

        payload =
            decodeJwtPart(parts[1]);

    }
    catch (error) {

        return false;

    }

    if (header.alg !== "RS256") {
        return false;
    }

    const domain =
        env.CF_ACCESS_TEAM_DOMAIN
            .replace(/^https?:\/\//i, "")
            .replace(/\/+$/, "");

    const expectedIssuer =
        "https://" + domain;

    if (payload.iss !== expectedIssuer) {
        return false;
    }

    const audiences =
        Array.isArray(payload.aud)
            ? payload.aud
            : [payload.aud];

    if (
        !audiences.includes(
            env.CF_ACCESS_AUD
        )
    ) {
        return false;
    }

    const now =
        Math.floor(Date.now() / 1000);

    if (
        typeof payload.exp !== "number" ||
        payload.exp <= now
    ) {
        return false;
    }

    if (
        typeof payload.nbf === "number" &&
        payload.nbf > now
    ) {
        return false;
    }

    if (
        env.ADMIN_EMAIL &&
        (
            typeof payload.email !== "string" ||
            payload.email.toLowerCase() !==
                env.ADMIN_EMAIL.toLowerCase()
        )
    ) {
        return false;
    }

    let signingKeys;

    try {

        signingKeys =
            await getAccessSigningKeys(env);

    }
    catch (error) {

        return false;

    }

    const matchingCertificate =
        signingKeys.find(
            function (certificate) {

                return (
                    certificate.kid === header.kid &&
                    certificate.public_key
                );

            }
        );

    if (!matchingCertificate) {
        return false;
    }

    try {

        const publicKey =
            await crypto.subtle.importKey(
                "jwk",
                matchingCertificate.public_key,
                {
                    name: "RSASSA-PKCS1-v1_5",
                    hash: "SHA-256"
                },
                false,
                ["verify"]
            );

        const signature =
            base64UrlToBytes(parts[2]);

        const signedContent =
            encodeText(
                parts[0] + "." + parts[1]
            );

        return await crypto.subtle.verify(
            "RSASSA-PKCS1-v1_5",
            publicKey,
            signature,
            signedContent
        );

    }
    catch (error) {

        return false;

    }

}


/* =====================================================
   20. CHECK ADMIN AUTHORIZATION
===================================================== */

async function requireAdmin(request, env) {

    return verifyAccessToken(
        request,
        env
    );

}


/* =====================================================
   21. PUBLIC STATUS ENDPOINT
===================================================== */

async function handleStatus(env) {

    try {

        const status =
            await checkStorageStatus(env);

        return jsonResponse(
            status,
            200
        );

    }
catch (error) {

    console.error(
        "[GitHub Encryption Worker] Status check failed:",
        error
    );

    return jsonResponse(
        {
            success: false,
            repositoryConnected: false,
            fileExists: false,
            storageValid: false,
            reason: "status_check_failed",
            message: error.message || "Unknown Worker error."
        },
        500
    );

}

}


/* =====================================================
   22. PROTECTED REPAIR ENDPOINT
===================================================== */

async function handleRepair(request, env) {

    const authorized =
        await requireAdmin(
            request,
            env
        );

    if (!authorized) {

        return errorResponse(
            "Administrator authorization is required.",
            401
        );

    }

    try {

        const result =
            await repairStorage(env);

        return jsonResponse(
            result,
            200
        );

    }
    catch (error) {

        return errorResponse(
            error.message ||
            "Storage repair failed.",
            500
        );

    }

}


/* =====================================================
   23. REQUEST ROUTER
===================================================== */

async function handleRequest(request, env) {

    const url =
        new URL(request.url);

    const path =
        url.pathname;

    const method =
        request.method.toUpperCase();


    /* ---------------------------------------------
       ORIGIN CHECK
    --------------------------------------------- */

    if (!validateOrigin(request, env)) {

        return errorResponse(
            "Request origin is not authorized.",
            403
        );

    }


    /* ---------------------------------------------
       CORS PREFLIGHT
    --------------------------------------------- */

    if (method === "OPTIONS") {

        return new Response(
            null,
            {
                status: 204,
                headers: corsHeaders(
                    request,
                    env
                )
            }
        );

    }


    /* ---------------------------------------------
       STATUS
    --------------------------------------------- */

    if (
        path === "/status" &&
        method === "GET"
    ) {

        const response =
            await handleStatus(env);

        const headers =
            new Headers(response.headers);

        Object.entries(
            corsHeaders(request, env)
        ).forEach(
            function ([key, value]) {
                headers.set(key, value);
            }
        );

        return new Response(
            response.body,
            {
                status: response.status,
                headers: headers
            }
        );

    }


    /* ---------------------------------------------
       ADMIN REPAIR
    --------------------------------------------- */

    if (
        path === "/admin/repair" &&
        method === "POST"
    ) {

        const response =
            await handleRepair(
                request,
                env
            );

        const headers =
            new Headers(response.headers);

        Object.entries(
            corsHeaders(request, env)
        ).forEach(
            function ([key, value]) {
                headers.set(key, value);
            }
        );

        return new Response(
            response.body,
            {
                status: response.status,
                headers: headers
            }
        );

    }


    /* ---------------------------------------------
       UNKNOWN ROUTE
    --------------------------------------------- */

    return errorResponse(
        "Endpoint not found.",
        404
    );

}


/* =====================================================
   24. WORKER ENTRY POINT
===================================================== */

export default {

    async fetch(request, env) {

        try {

            return await handleRequest(
                request,
                env
            );

        }
        catch (error) {

            return errorResponse(
                "The private encryption service encountered an error.",
                500
            );

        }

    }

};
