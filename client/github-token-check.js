
"use strict";

(function () {

    /* =====================================================
       01. CONFIGURATION
    ===================================================== */

    const OWNER = "bricemcrae2211";
    const REPOSITORY = "BriceMcRae-Development-Portfolio.io";
    const BRANCH = "main";

    const DATA_FOLDER = "4ENfasfasCdata";
    const FILE_NAME = "github-token.enc";
    const FILE_PATH = DATA_FOLDER + "/" + FILE_NAME;

    const API =
        "https://api.github.com/repos/" +
        OWNER + "/" + REPOSITORY;

    const FILE_API = API + "/contents/" + FILE_PATH;

    const KEY_LENGTH = 32;
    const IV_LENGTH = 12;
    const GCM_TAG_LENGTH = 16;

    const STORAGE_VERSION = 3;
    const STORAGE_ALGORITHM = "AES-256-GCM";

    window.githubEncryptionReady = false;

    let checkInProgress = false;

    /* =====================================================
       02. GITHUB REQUEST
    ===================================================== */

    function githubHeaders(token) {

        const headers = {
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28"
        };

        if (token) {
            headers.Authorization = "Bearer " + token;
        }

        return headers;
    }

    async function githubRequest(url, token, options = {}) {

        const response = await fetch(url, {
            ...options,
            headers: {
                ...githubHeaders(token),
                ...(options.headers || {})
            },
            cache: "no-store"
        });

        const responseText = await response.text();

        let result = {};

        try {
            result = responseText ? JSON.parse(responseText) : {};
        } catch {
            throw new Error("GitHub returned invalid JSON.");
        }

        if (!response.ok) {

            const error = new Error(
                result.message ||
                "GitHub HTTP error: " + response.status
            );

            error.status = response.status;

            throw error;
        }

        return result;
    }

    /* =====================================================
       03. BASE64
    ===================================================== */

    function encodeBase64(bytes) {

        let binary = "";

        for (const byte of bytes) {
            binary += String.fromCharCode(byte);
        }

        return btoa(binary);
    }

    function decodeBase64(value) {

        if (
            typeof value !== "string" ||
            !value ||
            value.length % 4 !== 0 ||
            !/^[A-Za-z0-9+/]*={0,2}$/.test(value)
        ) {
            throw new Error("Invalid Base64 data.");
        }

        const binary = atob(value);
        const bytes = new Uint8Array(binary.length);

        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }

        return bytes;
    }

    /* =====================================================
       04. GENERATE ENCRYPTION KEY
    ===================================================== */

    function generateEncryptionKey() {

        return crypto.getRandomValues(
            new Uint8Array(KEY_LENGTH)
        );
    }

    /* =====================================================
       05. ENCRYPT GITHUB TOKEN
    ===================================================== */

    async function encryptGitHubToken(githubToken, rawKey) {

        const iv = crypto.getRandomValues(
            new Uint8Array(IV_LENGTH)
        );

        const encryptionKey = await crypto.subtle.importKey(
            "raw",
            rawKey,
            {
                name: "AES-GCM"
            },
            false,
            ["encrypt"]
        );

        const encrypted = await crypto.subtle.encrypt(
            {
                name: "AES-GCM",
                iv: iv
            },
            encryptionKey,
            new TextEncoder().encode(githubToken)
        );

        return {
            algorithm: STORAGE_ALGORITHM,
            iv: encodeBase64(iv),
            ciphertext: encodeBase64(
                new Uint8Array(encrypted)
            )
        };
    }

    /* =====================================================
       06. DECRYPT GITHUB TOKEN
    ===================================================== */

    async function decryptGitHubToken(encryptedToken, rawKey) {

        const encryptionKey = await crypto.subtle.importKey(
            "raw",
            rawKey,
            {
                name: "AES-GCM"
            },
            false,
            ["decrypt"]
        );

        const decrypted = await crypto.subtle.decrypt(
            {
                name: "AES-GCM",
                iv: decodeBase64(encryptedToken.iv)
            },
            encryptionKey,
            decodeBase64(encryptedToken.ciphertext)
        );

        return new TextDecoder().decode(decrypted);
    }

    /* =====================================================
       07. CREATE STORAGE
    ===================================================== */

    async function createEncryptedStorage(githubToken) {

        const encryptionKey = generateEncryptionKey();

        const encryptedToken = await encryptGitHubToken(
            githubToken,
            encryptionKey
        );

        const storage = {

            version: STORAGE_VERSION,

            algorithm: STORAGE_ALGORITHM,

            filePath: FILE_PATH,

            recoveryKey: {
                algorithm: "AES-256",
                encoding: "base64",
                key: encodeBase64(encryptionKey)
            },

            encryptedToken: encryptedToken,

            createdAt: new Date().toISOString()
        };

        return {
            storage: storage,
            content: JSON.stringify(storage, null, 4)
        };
    }

    /* =====================================================
       08. VALIDATE STORAGE
    ===================================================== */

    function validateStorage(storage) {

        if (
            !storage ||
            typeof storage !== "object" ||
            Array.isArray(storage)
        ) {
            return false;
        }

        if (
            storage.version !== STORAGE_VERSION ||
            storage.algorithm !== STORAGE_ALGORITHM ||
            storage.filePath !== FILE_PATH
        ) {
            return false;
        }

        if (
            !storage.recoveryKey ||
            storage.recoveryKey.algorithm !== "AES-256" ||
            storage.recoveryKey.encoding !== "base64"
        ) {
            return false;
        }

        if (
            !storage.encryptedToken ||
            storage.encryptedToken.algorithm !== STORAGE_ALGORITHM
        ) {
            return false;
        }

        if (
            typeof storage.createdAt !== "string" ||
            !Number.isFinite(Date.parse(storage.createdAt))
        ) {
            return false;
        }

        try {

            const key = decodeBase64(storage.recoveryKey.key);
            const iv = decodeBase64(storage.encryptedToken.iv);
            const ciphertext = decodeBase64(
                storage.encryptedToken.ciphertext
            );

            return (
                key.length === KEY_LENGTH &&
                iv.length === IV_LENGTH &&
                ciphertext.length > GCM_TAG_LENGTH
            );

        } catch {
            return false;
        }
    }

    /* =====================================================
       09. DECRYPT COMPLETE STORAGE
    ===================================================== */

    async function decryptStorage(storage) {

        if (!validateStorage(storage)) {
            throw new Error("Encrypted storage structure is invalid.");
        }

        const recoveryKey = decodeBase64(
            storage.recoveryKey.key
        );

        return decryptGitHubToken(
            storage.encryptedToken,
            recoveryKey
        );
    }

    /* =====================================================
       10. READ GITHUB STORAGE FILE
    ===================================================== */

    async function readStorageFile(token) {

        try {

            const file = await githubRequest(
                FILE_API + "?ref=" + encodeURIComponent(BRANCH),
                token,
                {
                    method: "GET"
                }
            );

            if (!file.content || file.encoding !== "base64") {
                throw new Error("GitHub file has no readable Base64 content.");
            }

            const bytes = decodeBase64(
                file.content.replace(/\s/g, "")
            );

            const rawContent = new TextDecoder(
                "utf-8",
                { fatal: true }
            ).decode(bytes);

            let storage;

            try {
                storage = JSON.parse(rawContent);
            } catch {
                throw new Error("GitHub storage contains invalid JSON.");
            }

            return {
                exists: true,
                sha: file.sha,
                size: file.size,
                path: file.path,
                rawContent: rawContent,
                storage: storage
            };

        } catch (error) {

            if (error.status === 404) {

                return {
                    exists: false,
                    sha: null,
                    size: 0,
                    storage: null,
                    rawContent: null
                };
            }

            throw error;
        }
    }

    /* =====================================================
       11. REQUEST GITHUB TOKEN
    ===================================================== */

    function requestGitHubToken() {

        const token = prompt(
            "GITHUB ACCESS TOKEN\n\n" +
            "The encrypted token file does not exist yet.\n\n" +
            "Enter your GitHub access token:"
        );

        if (token === null) {
            throw new Error("GitHub token entry cancelled.");
        }

        if (!token.trim()) {
            throw new Error("GitHub token cannot be empty.");
        }

        return token.trim();
    }

    /* =====================================================
       12. SAVE STORAGE FILE
    ===================================================== */

    async function saveStorageFile(token, content, existingSha) {

        const body = {
            message: "Create password-free encrypted GitHub token storage",
            content: encodeBase64(
                new TextEncoder().encode(content)
            ),
            branch: BRANCH
        };

        if (existingSha) {
            body.sha = existingSha;
        }

        const result = await githubRequest(
            FILE_API,
            token,
            {
                method: "PUT",
                body: JSON.stringify(body)
            }
        );

        if (
            !result.content ||
            result.content.path !== FILE_PATH ||
            !result.content.sha
        ) {
            throw new Error("GitHub did not confirm the saved file.");
        }

        return result;
    }

    /* =====================================================
       13. VERIFY SAVED STORAGE
    ===================================================== */

    async function verifySavedStorage(token, expectedStorage) {

        const savedFile = await readStorageFile(token);

        if (!savedFile.exists) {
            throw new Error("Saved encrypted file could not be found.");
        }

        if (!validateStorage(savedFile.storage)) {
            throw new Error("Saved encrypted file failed validation.");
        }

        if (
            JSON.stringify(savedFile.storage) !==
            JSON.stringify(expectedStorage)
        ) {
            throw new Error("Saved storage does not match generated storage.");
        }

        const restoredToken = await decryptStorage(
            savedFile.storage
        );

        if (!restoredToken) {
            throw new Error("Decrypted GitHub token is empty.");
        }

        if (restoredToken !== token) {
            throw new Error("Decrypted token does not match the original token.");
        }

        return {
            verified: true,
            fileExists: true,
            keyValid: true,
            tokenEncrypted: true,
            tokenDecrypted: true,
            passwordRequired: false,
            indexedDBRequired: false,
            path: FILE_PATH,
            size: savedFile.size,
            sha: savedFile.sha
        };
    }

    /* =====================================================
       14. CHECK REPOSITORY
    ===================================================== */

    async function checkRepository(token) {

        return githubRequest(
            API,
            token,
            {
                method: "GET"
            }
        );
    }

    /* =====================================================
       15. CREATE ENCRYPTED FILE
    ===================================================== */

    async function createGitHubTokenFile(token, existing) {

        console.log("Generating random AES-256 key...");

        const generated = await createEncryptedStorage(token);

        console.log("Encrypting GitHub token...");

        const decryptedTest = await decryptStorage(
            generated.storage
        );

        if (decryptedTest !== token) {
            throw new Error("Initial encryption verification failed.");
        }

        console.log("Saving encrypted token file to GitHub...");

        await saveStorageFile(
            token,
            generated.content,
            existing ? existing.sha : null
        );

        console.log("Verifying saved encrypted token file...");

        return verifySavedStorage(
            token,
            generated.storage
        );
    }

    /* =====================================================
       16. MAIN STARTUP CHECK
    ===================================================== */

    async function checkGitHubEncryptionFile() {

        if (checkInProgress) {
            return null;
        }

        checkInProgress = true;
        window.githubEncryptionReady = false;

        try {

            let existing = null;

            /*
                STEP 1:
                Check whether the encrypted file exists.
            */

            try {

                existing = await readStorageFile(null);

            } catch (error) {

                if (error.status !== 401) {
                    throw error;
                }
            }

            /*
                STEP 2:
                If a valid version 3 file already exists,
                no new token or key is required.
            */

            if (existing && existing.exists) {

                if (validateStorage(existing.storage)) {

                    window.githubEncryptionReady = true;

                    console.log(
                        "Existing encrypted GitHub token file is valid."
                    );

                    return {
                        success: true,
                        exists: true,
                        created: false,
                        path: FILE_PATH
                    };
                }

                console.warn(
                    "Existing file is not a valid version 3 file. It will be replaced."
                );
            }

            /*
                STEP 3:
                Request GitHub token.
            */

            const githubToken = requestGitHubToken();

            /*
                STEP 4:
                Verify repository access.
            */

            await checkRepository(githubToken);

            /*
                STEP 5:
                Recheck the file using authenticated access.
            */

            existing = await readStorageFile(githubToken);

            /*
                STEP 6:
                Create and save encrypted storage.
            */

            const verification = await createGitHubTokenFile(
                githubToken,
                existing
            );

            /*
                STEP 7:
                Mark storage as ready.
            */

            window.githubEncryptionReady = true;

            console.log(
                "Encrypted GitHub token file successfully created.",
                verification
            );

            return {
                success: true,
                exists: true,
                created: true,
                verified: true,
                passwordRequired: false,
                indexedDBRequired: false,
                path: FILE_PATH
            };

        } catch (error) {

            window.githubEncryptionReady = false;

            console.error(
                "GitHub encryption startup check failed:",
                error
            );

            alert(
                "GITHUB STORAGE ERROR\n\n" +
                error.message +
                "\n\nStorage is not marked as ready."
            );

            return null;

        } finally {

            checkInProgress = false;
        }
    }

    /* =====================================================
       17. GLOBAL FUNCTIONS
    ===================================================== */

    window.checkGitHubEncryptionFile =
        checkGitHubEncryptionFile;

    window.decryptGitHubTokenStorage =
        decryptStorage;

    window.validateGitHubTokenStorage =
        validateStorage;

    /* =====================================================
       18. AUTOMATIC STARTUP
    ===================================================== */

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            function () {
                checkGitHubEncryptionFile();
            },
            { once: true }
        );

    } else {

        checkGitHubEncryptionFile();
    }

})();
