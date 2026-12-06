
"use strict";

(function () {

    /* =====================================================
       01. CONFIGURATION
    ===================================================== */

    const DEBUG_MODE = true;

    const OWNER = "bricemcrae2211";
    const REPOSITORY = "BriceMcRae-Development-Portfolio.io";
    const BRANCH = "main";

    const DATA_FOLDER = "ENCdata";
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
       02. DEBUG SYSTEM
    ===================================================== */

    function debugLog(message, data = null) {

        if (!DEBUG_MODE) return;

        if (data !== null) {
            console.log("[GITHUB ENCRYPTION]", message, data);
        } else {
            console.log("[GITHUB ENCRYPTION]", message);
        }
    }

    function debugWarn(message, data = null) {

        if (!DEBUG_MODE) return;

        console.warn("[GITHUB ENCRYPTION]", message, data || "");
    }

    function debugError(message, error = null) {

        if (!DEBUG_MODE) return;

        console.error("[GITHUB ENCRYPTION]", message, error || "");
    }

    /* =====================================================
       03. COPY ERROR MESSAGE
    ===================================================== */

    async function copyErrorMessage(text, button) {

        try {

            if (navigator.clipboard && window.isSecureContext) {

                await navigator.clipboard.writeText(text);

            } else {

                const textarea = document.createElement("textarea");

                textarea.value = text;
                textarea.style.position = "fixed";
                textarea.style.opacity = "0";

                document.body.appendChild(textarea);

                textarea.select();

                const copied = document.execCommand("copy");

                textarea.remove();

                if (!copied) {
                    throw new Error("Browser copy operation failed.");
                }
            }

            button.textContent = "COPIED!";

            setTimeout(function () {
                button.textContent = "COPY ERROR";
            }, 2000);

        } catch (error) {

            debugError("Copy error failed.", error);

            button.textContent = "COPY FAILED";
        }
    }

    /* =====================================================
       04. ERROR MESSAGE SYSTEM
    ===================================================== */

    function showError(title, message, error = null, details = {}) {

        const errorInformation = {

            title: title,

            message: message,

            errorName: error ? error.name : null,

            errorMessage: error ? error.message : null,

            httpStatus: error ? error.status || null : null,

            details: details,

            timestamp: new Date().toISOString(),

            debugMode: DEBUG_MODE

        };

        const errorText = JSON.stringify(
            errorInformation,
            null,
            4
        );

        debugError(title, errorInformation);

        const overlay = document.createElement("div");

        overlay.style.cssText = `
            position: fixed;
            inset: 0;
            z-index: 999999;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            background: rgba(0,0,0,0.85);
            font-family: Arial, sans-serif;
        `;

        const panel = document.createElement("div");

        panel.style.cssText = `
            width: 100%;
            max-width: 650px;
            max-height: 85vh;
            overflow: auto;
            padding: 24px;
            background: #181818;
            color: #ffffff;
            border: 2px solid #ff4444;
            border-radius: 8px;
        `;

        const heading = document.createElement("h2");

        heading.textContent = title;

        heading.style.cssText = `
            color: #ff5555;
            margin-top: 0;
        `;

        const description = document.createElement("p");

        description.textContent = message;

        description.style.cssText = `
            white-space: pre-wrap;
            overflow-wrap: anywhere;
        `;

        const output = document.createElement("pre");

        output.textContent = errorText;

        output.style.cssText = `
            padding: 12px;
            background: #080808;
            color: #dddddd;
            white-space: pre-wrap;
            overflow-wrap: anywhere;
            overflow: auto;
            font-size: 12px;
            max-height: 300px;
        `;

        const buttonContainer = document.createElement("div");

        buttonContainer.style.cssText = `
            display: flex;
            gap: 10px;
            flex-wrap: wrap;
            margin-top: 18px;
        `;

        const copyButton = document.createElement("button");

        copyButton.textContent = "COPY ERROR";

        copyButton.style.cssText = `
            padding: 12px 18px;
            background: #2678dc;
            color: white;
            border: none;
            border-radius: 5px;
            cursor: pointer;
            font-weight: bold;
        `;

        copyButton.addEventListener("click", function () {
            copyErrorMessage(errorText, copyButton);
        });

        const closeButton = document.createElement("button");

        closeButton.textContent = "CLOSE";

        closeButton.style.cssText = `
            padding: 12px 18px;
            background: #444444;
            color: white;
            border: none;
            border-radius: 5px;
            cursor: pointer;
            font-weight: bold;
        `;

        closeButton.addEventListener("click", function () {
            overlay.remove();
        });

        buttonContainer.appendChild(copyButton);
        buttonContainer.appendChild(closeButton);

        panel.appendChild(heading);
        panel.appendChild(description);
        panel.appendChild(output);
        panel.appendChild(buttonContainer);

        overlay.appendChild(panel);

        document.body.appendChild(overlay);

        return errorInformation;
    }

    /* =====================================================
       05. GITHUB REQUEST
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

        debugLog("GitHub request started.", {
            url: url,
            method: options.method || "GET"
        });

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

            const error = new Error("GitHub returned invalid JSON.");

            error.status = response.status;

            throw error;
        }

        if (!response.ok) {

            const error = new Error(
                result.message ||
                "GitHub HTTP error: " + response.status
            );

            error.status = response.status;

            throw error;
        }

        debugLog("GitHub request successful.", {
            status: response.status
        });

        return result;
    }

    /* =====================================================
       06. BASE64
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
       07. GENERATE ENCRYPTION KEY
    ===================================================== */

    function generateEncryptionKey() {

        return crypto.getRandomValues(
            new Uint8Array(KEY_LENGTH)
        );
    }

    /* =====================================================
       08. ENCRYPT GITHUB TOKEN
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
       09. DECRYPT GITHUB TOKEN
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
       10. CREATE STORAGE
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
       11. VALIDATE STORAGE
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
       12. DECRYPT COMPLETE STORAGE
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
       13. READ GITHUB STORAGE FILE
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

            debugLog("Storage file successfully read.", {
                path: file.path,
                size: file.size
            });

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

                debugLog("Encrypted storage file does not exist.");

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
       14. REQUEST GITHUB TOKEN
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
       15. SAVE STORAGE FILE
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

        debugLog("Encrypted storage file saved.", {
            path: result.content.path,
            sha: result.content.sha
        });

        return result;
    }

    /* =====================================================
       16. VERIFY SAVED STORAGE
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

        debugLog("Saved encrypted storage successfully verified.");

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
       17. CHECK REPOSITORY
    ===================================================== */

    async function checkRepository(token) {

        debugLog("Checking repository access.");

        return githubRequest(
            API,
            token,
            {
                method: "GET"
            }
        );
    }

    /* =====================================================
       18. CREATE ENCRYPTED FILE
    ===================================================== */

    async function createGitHubTokenFile(token, existing) {

        debugLog("Generating random AES-256 key.");

        const generated = await createEncryptedStorage(token);

        debugLog("Encrypting GitHub token.");

        const decryptedTest = await decryptStorage(
            generated.storage
        );

        if (decryptedTest !== token) {
            throw new Error("Initial encryption verification failed.");
        }

        debugLog("Saving encrypted token file to GitHub.");

        await saveStorageFile(
            token,
            generated.content,
            existing ? existing.sha : null
        );

        debugLog("Verifying saved encrypted token file.");

        return verifySavedStorage(
            token,
            generated.storage
        );
    }

    /* =====================================================
       19. MAIN STARTUP CHECK
    ===================================================== */

    async function checkGitHubEncryptionFile() {

        if (checkInProgress) {
            debugWarn("Startup check already running.");
            return null;
        }

        checkInProgress = true;

        window.githubEncryptionReady = false;

        debugLog("Starting GitHub encryption check.");

        try {

            let existing = null;

            /* STEP 1: CHECK FILE */

            try {

                existing = await readStorageFile(null);

            } catch (error) {

                if (error.status !== 401) {
                    throw error;
                }

                debugLog("Authentication required to access storage.");
            }

            /* STEP 2: VALIDATE EXISTING FILE */

            if (existing && existing.exists) {

                if (validateStorage(existing.storage)) {

                    window.githubEncryptionReady = true;

                    debugLog("Existing encrypted storage is valid.");

                    return {
                        success: true,
                        exists: true,
                        created: false,
                        path: FILE_PATH
                    };
                }

                debugWarn(
                    "Existing storage is invalid and requires replacement."
                );
            }

            /* STEP 3: REQUEST TOKEN */

            const githubToken = requestGitHubToken();

            /* STEP 4: CHECK REPOSITORY */

            await checkRepository(githubToken);

            /* STEP 5: RECHECK FILE */

            existing = await readStorageFile(githubToken);

            /* STEP 6: CREATE STORAGE */

            const verification = await createGitHubTokenFile(
                githubToken,
                existing
            );

            /* STEP 7: READY */

            window.githubEncryptionReady = true;

            debugLog(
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

            showError(
                "GITHUB STORAGE ERROR",
                error.message || "An unknown error occurred.",
                error,
                {
                    repository: OWNER + "/" + REPOSITORY,
                    branch: BRANCH,
                    filePath: FILE_PATH,
                    operation: "GitHub encryption startup check"
                }
            );

            return null;

        } finally {

            checkInProgress = false;

            debugLog(
                "Startup check finished.",
                {
                    ready: window.githubEncryptionReady
                }
            );
        }
    }

    /* =====================================================
       20. GLOBAL FUNCTIONS
    ===================================================== */

    window.checkGitHubEncryptionFile =
        checkGitHubEncryptionFile;

    window.decryptGitHubTokenStorage =
        decryptStorage;

    window.validateGitHubTokenStorage =
        validateStorage;

    window.showGitHubStorageError =
        showError;

    window.githubEncryptionDebug = DEBUG_MODE;

    /* =====================================================
       21. AUTOMATIC STARTUP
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
