
"use strict";

(function () {

    /* =====================================================
       01. CONFIGURATION
    ===================================================== */

    const OWNER = "bricemcrae2211";
    const REPOSITORY = "BriceMcRae-Development-Portfolio.io";
    const BRANCH = "main";

    const DATA_FOLDER = "4ENCdata";
    const FILE_NAME = "github-token.enc";
    const FILE_PATH = DATA_FOLDER + "/" + FILE_NAME;

    const API =
        "https://api.github.com/repos/" +
        OWNER + "/" + REPOSITORY;

    const FILE_API = API + "/contents/" + FILE_PATH;

    const ITERATIONS = 310000;

    const KEY_LENGTH = 32;
    const SALT_LENGTH = 16;
    const IV_LENGTH = 12;
    const GCM_TAG_LENGTH = 16;

    const MIN_PASSWORD_LENGTH = 12;

    /* =====================================================
       02. AUTOMATIC PASSWORD RECOVERY KEY

       A non-exportable browser key encrypts the password.
       The encrypted password is saved in GitHub JSON.

       The browser key stays in IndexedDB.
    ===================================================== */

    const DATABASE_NAME = "GitHubEncryptionDatabase";
    const DATABASE_VERSION = 1;
    const OBJECT_STORE = "encryptionKeys";

    const DEVICE_KEY_NAME = "github-password-device-key";

    const PASSWORD_ENVELOPE_ALGORITHM = "AES-256-GCM";

    /* =====================================================
       03. GLOBAL STATUS
    ===================================================== */

    window.githubEncryptionReady = false;

    let checkInProgress = false;

    /* =====================================================
       04. GITHUB HEADERS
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

    /* =====================================================
       05. GITHUB REQUEST
    ===================================================== */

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
       06. BASE64 ENCODING
    ===================================================== */

    function encodeBase64(bytes) {

        let binary = "";

        for (const byte of bytes) {
            binary += String.fromCharCode(byte);
        }

        return btoa(binary);
    }

    /* =====================================================
       07. BASE64 DECODING
    ===================================================== */

    function decodeBase64(value) {

        if (
            typeof value !== "string" ||
            !value ||
            value.length % 4 !== 0 ||
            !/^[A-Za-z0-9+/]*={0,2}$/.test(value)
        ) {
            throw new Error("Invalid Base64 format.");
        }

        const binary = atob(value);

        const bytes = new Uint8Array(binary.length);

        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }

        return bytes;
    }

    /* =====================================================
       08. OPEN INDEXED DATABASE
    ===================================================== */

    function openDeviceDatabase() {

        return new Promise((resolve, reject) => {

            const request = indexedDB.open(
                DATABASE_NAME,
                DATABASE_VERSION
            );

            request.onupgradeneeded = function () {

                const database = request.result;

                if (!database.objectStoreNames.contains(OBJECT_STORE)) {

                    database.createObjectStore(OBJECT_STORE);
                }
            };

            request.onsuccess = function () {
                resolve(request.result);
            };

            request.onerror = function () {
                reject(request.error);
            };
        });
    }

    /* =====================================================
       09. READ DEVICE KEY
    ===================================================== */

    async function readDeviceKey() {

        const database = await openDeviceDatabase();

        return new Promise((resolve, reject) => {

            const transaction = database.transaction(
                OBJECT_STORE,
                "readonly"
            );

            const request = transaction
                .objectStore(OBJECT_STORE)
                .get(DEVICE_KEY_NAME);

            request.onsuccess = function () {

                const key = request.result || null;

                database.close();

                resolve(key);
            };

            request.onerror = function () {

                database.close();

                reject(request.error);
            };
        });
    }

    /* =====================================================
       10. SAVE DEVICE KEY
    ===================================================== */

    async function saveDeviceKey(key) {

        const database = await openDeviceDatabase();

        return new Promise((resolve, reject) => {

            const transaction = database.transaction(
                OBJECT_STORE,
                "readwrite"
            );

            const request = transaction
                .objectStore(OBJECT_STORE)
                .put(key, DEVICE_KEY_NAME);

            request.onsuccess = function () {

                database.close();

                resolve();
            };

            request.onerror = function () {

                database.close();

                reject(request.error);
            };
        });
    }

    /* =====================================================
       11. GET OR CREATE DEVICE KEY
    ===================================================== */

    async function getDeviceKey() {

        let key = await readDeviceKey();

        if (key) {
            return key;
        }

        key = await crypto.subtle.generateKey(
            {
                name: "AES-GCM",
                length: 256
            },
            false,
            ["encrypt", "decrypt"]
        );

        await saveDeviceKey(key);

        return key;
    }

    /* =====================================================
       12. ENCRYPT PASSWORD
    ===================================================== */

    async function encryptPassword(password) {

        const deviceKey = await getDeviceKey();

        const iv = crypto.getRandomValues(
            new Uint8Array(IV_LENGTH)
        );

        const encrypted = await crypto.subtle.encrypt(
            {
                name: "AES-GCM",
                iv: iv
            },
            deviceKey,
            new TextEncoder().encode(password)
        );

        return {

            algorithm: PASSWORD_ENVELOPE_ALGORITHM,

            iv: encodeBase64(iv),

            ciphertext: encodeBase64(
                new Uint8Array(encrypted)
            )
        };
    }

    /* =====================================================
       13. DECRYPT PASSWORD
    ===================================================== */

    async function decryptPassword(envelope) {

        const deviceKey = await readDeviceKey();

        if (!deviceKey) {

            throw new Error(
                "Automatic password recovery key is missing from IndexedDB."
            );
        }

        const decrypted = await crypto.subtle.decrypt(
            {
                name: "AES-GCM",
                iv: decodeBase64(envelope.iv)
            },
            deviceKey,
            decodeBase64(envelope.ciphertext)
        );

        return new TextDecoder().decode(decrypted);
    }

    /* =====================================================
       14. CHECK REPOSITORY
    ===================================================== */

    async function checkRepository(token) {

        return githubRequest(API, token, {
            method: "GET"
        });
    }

    /* =====================================================
       15. READ STORAGE FILE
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

                return {
                    exists: true,
                    validContent: false,
                    size: file.size || 0,
                    sha: file.sha,
                    storage: null,
                    rawContent: null
                };
            }

            const bytes = decodeBase64(
                file.content.replace(/\s/g, "")
            );

            const rawContent = new TextDecoder(
                "utf-8",
                { fatal: true }
            ).decode(bytes);

            let storage = null;

            try {
                storage = JSON.parse(rawContent);
            } catch {
                storage = null;
            }

            return {
                exists: true,
                validContent: true,
                size: file.size,
                sha: file.sha,
                path: file.path,
                rawContent: rawContent,
                storage: storage
            };

        } catch (error) {

            if (error.status === 404) {

                return {
                    exists: false,
                    validContent: false,
                    size: 0,
                    sha: null,
                    storage: null,
                    rawContent: null
                };
            }

            throw error;
        }
    }

    /* =====================================================
       16. VALIDATE ENCRYPTED PASSWORD
    ===================================================== */

    function validateEncryptedPassword(password) {

        if (
            !password ||
            typeof password !== "object" ||
            Array.isArray(password)
        ) {
            return false;
        }

        if (
            password.algorithm !== PASSWORD_ENVELOPE_ALGORITHM
        ) {
            return false;
        }

        try {

            const iv = decodeBase64(password.iv);
            const ciphertext = decodeBase64(password.ciphertext);

            return (
                iv.length === IV_LENGTH &&
                ciphertext.length > GCM_TAG_LENGTH
            );

        } catch {
            return false;
        }
    }

    /* =====================================================
       17. VALIDATE ENCRYPTED AES KEY
    ===================================================== */

    function validateEncryptedKey(key) {

        if (
            !key ||
            typeof key !== "object" ||
            Array.isArray(key)
        ) {
            return false;
        }

        if (
            key.algorithm !== "AES-256-GCM" ||
            key.kdf !== "PBKDF2-SHA256" ||
            key.iterations !== ITERATIONS
        ) {
            return false;
        }

        try {

            const salt = decodeBase64(key.salt);
            const iv = decodeBase64(key.iv);
            const ciphertext = decodeBase64(key.ciphertext);

            return (
                salt.length === SALT_LENGTH &&
                iv.length === IV_LENGTH &&
                ciphertext.length === KEY_LENGTH + GCM_TAG_LENGTH
            );

        } catch {
            return false;
        }
    }

    /* =====================================================
       18. VALIDATE ENCRYPTED TOKEN
    ===================================================== */

    function validateEncryptedToken(token) {

        if (
            !token ||
            typeof token !== "object" ||
            Array.isArray(token)
        ) {
            return false;
        }

        if (token.algorithm !== "AES-256-GCM") {
            return false;
        }

        try {

            const iv = decodeBase64(token.iv);
            const ciphertext = decodeBase64(token.ciphertext);

            return (
                iv.length === IV_LENGTH &&
                ciphertext.length > GCM_TAG_LENGTH
            );

        } catch {
            return false;
        }
    }

    /* =====================================================
       19. VALIDATE COMPLETE JSON STRUCTURE
    ===================================================== */

    function validateStorageStructure(storage) {

        if (
            !storage ||
            typeof storage !== "object" ||
            Array.isArray(storage)
        ) {
            return false;
        }

        const requiredFields = [
            "version",
            "algorithm",
            "kdf",
            "iterations",
            "encryptedPassword",
            "encryptedKey",
            "encryptedToken",
            "createdAt"
        ];

        if (
            Object.keys(storage).length !== requiredFields.length
        ) {
            return false;
        }

        for (const field of requiredFields) {

            if (
                !Object.prototype.hasOwnProperty.call(storage, field)
            ) {
                return false;
            }
        }

        if (
            storage.version !== 2 ||
            storage.algorithm !== "AES-256-GCM" ||
            storage.kdf !== "PBKDF2-SHA256" ||
            storage.iterations !== ITERATIONS
        ) {
            return false;
        }

        if (!validateEncryptedPassword(storage.encryptedPassword)) {
            return false;
        }

        if (!validateEncryptedKey(storage.encryptedKey)) {
            return false;
        }

        if (!validateEncryptedToken(storage.encryptedToken)) {
            return false;
        }

        if (
            typeof storage.createdAt !== "string" ||
            !Number.isFinite(Date.parse(storage.createdAt))
        ) {
            return false;
        }

        return true;
    }

    /* =====================================================
       20. VALIDATE JSON FORMATTING
    ===================================================== */

    function validateJSONFormatting(rawContent, storage) {

        if (
            typeof rawContent !== "string" ||
            !storage
        ) {
            return false;
        }

        try {

            const expected = JSON.stringify(storage, null, 4);

            const actual = rawContent
                .replace(/\r\n/g, "\n")
                .replace(/\n$/, "");

            return (
                actual === expected &&
                actual.includes("\n")
            );

        } catch {
            return false;
        }
    }

    /* =====================================================
       21. VALIDATE EVERYTHING
    ===================================================== */

    function validateCompleteStorage(file) {

        if (!file.exists) {
            return { valid: false, reason: "Storage file is missing." };
        }

        if (!file.size || file.size <= 0) {
            return { valid: false, reason: "Storage file is empty." };
        }

        if (!file.validContent) {
            return { valid: false, reason: "Storage file content is invalid." };
        }

        if (!file.storage) {
            return { valid: false, reason: "Storage contains invalid JSON." };
        }

        if (!validateStorageStructure(file.storage)) {
            return {
                valid: false,
                reason: "Storage structure or encrypted fields are invalid."
            };
        }

        if (!validateJSONFormatting(file.rawContent, file.storage)) {
            return {
                valid: false,
                reason: "JSON formatting is incorrect. Four-space multiline formatting is required."
            };
        }

        return {
            valid: true,
            reason: "Storage is completely valid."
        };
    }

    /* =====================================================
       22. GENERATE AES KEY
    ===================================================== */

    function generateEncryptionKey() {

        return crypto.getRandomValues(
            new Uint8Array(KEY_LENGTH)
        );
    }

    /* =====================================================
       23. DERIVE PASSWORD KEY
    ===================================================== */

    async function derivePasswordKey(password, salt) {

        const material = await crypto.subtle.importKey(
            "raw",
            new TextEncoder().encode(password),
            "PBKDF2",
            false,
            ["deriveKey"]
        );

        return crypto.subtle.deriveKey(
            {
                name: "PBKDF2",
                salt: salt,
                iterations: ITERATIONS,
                hash: "SHA-256"
            },
            material,
            {
                name: "AES-GCM",
                length: 256
            },
            false,
            ["encrypt", "decrypt"]
        );
    }

    /* =====================================================
       24. ENCRYPT AES KEY
    ===================================================== */

    async function encryptEncryptionKey(encryptionKey, password) {

        const salt = crypto.getRandomValues(
            new Uint8Array(SALT_LENGTH)
        );

        const iv = crypto.getRandomValues(
            new Uint8Array(IV_LENGTH)
        );

        const passwordKey = await derivePasswordKey(
            password,
            salt
        );

        const encrypted = await crypto.subtle.encrypt(
            {
                name: "AES-GCM",
                iv: iv
            },
            passwordKey,
            encryptionKey
        );

        return {
            algorithm: "AES-256-GCM",
            kdf: "PBKDF2-SHA256",
            iterations: ITERATIONS,
            salt: encodeBase64(salt),
            iv: encodeBase64(iv),
            ciphertext: encodeBase64(new Uint8Array(encrypted))
        };
    }

    /* =====================================================
       25. DECRYPT AES KEY
    ===================================================== */

    async function decryptEncryptionKey(encryptedKey, password) {

        const passwordKey = await derivePasswordKey(
            password,
            decodeBase64(encryptedKey.salt)
        );

        return crypto.subtle.decrypt(
            {
                name: "AES-GCM",
                iv: decodeBase64(encryptedKey.iv)
            },
            passwordKey,
            decodeBase64(encryptedKey.ciphertext)
        );
    }

    /* =====================================================
       26. ENCRYPT GITHUB TOKEN
    ===================================================== */

    async function encryptGitHubToken(githubToken, encryptionKey) {

        const iv = crypto.getRandomValues(
            new Uint8Array(IV_LENGTH)
        );

        const importedKey = await crypto.subtle.importKey(
            "raw",
            encryptionKey,
            { name: "AES-GCM" },
            false,
            ["encrypt"]
        );

        const encrypted = await crypto.subtle.encrypt(
            {
                name: "AES-GCM",
                iv: iv
            },
            importedKey,
            new TextEncoder().encode(githubToken)
        );

        return {
            algorithm: "AES-256-GCM",
            iv: encodeBase64(iv),
            ciphertext: encodeBase64(new Uint8Array(encrypted))
        };
    }

    /* =====================================================
       27. DECRYPT GITHUB TOKEN
    ===================================================== */

    async function decryptGitHubToken(encryptedToken, encryptionKey) {

        const importedKey = await crypto.subtle.importKey(
            "raw",
            encryptionKey,
            { name: "AES-GCM" },
            false,
            ["decrypt"]
        );

        const decrypted = await crypto.subtle.decrypt(
            {
                name: "AES-GCM",
                iv: decodeBase64(encryptedToken.iv)
            },
            importedKey,
            decodeBase64(encryptedToken.ciphertext)
        );

        return new TextDecoder().decode(decrypted);
    }

    /* =====================================================
       28. TEST ALL ENCRYPTION
    ===================================================== */

    async function testEncryption(
        password,
        encryptionKey,
        encryptedPassword,
        encryptedKey,
        encryptedToken,
        originalToken
    ) {

        const restoredPassword = await decryptPassword(
            encryptedPassword
        );

        if (restoredPassword !== password) {
            throw new Error("Password encryption test failed.");
        }

        const restoredKey = await decryptEncryptionKey(
            encryptedKey,
            restoredPassword
        );

        const restoredKeyBytes = new Uint8Array(restoredKey);

        if (restoredKeyBytes.length !== KEY_LENGTH) {
            throw new Error("AES key length verification failed.");
        }

        for (let i = 0; i < KEY_LENGTH; i++) {

            if (restoredKeyBytes[i] !== encryptionKey[i]) {
                throw new Error("AES key verification failed.");
            }
        }

        const restoredToken = await decryptGitHubToken(
            encryptedToken,
            restoredKey
        );

        if (restoredToken !== originalToken) {
            throw new Error("GitHub token verification failed.");
        }

        return true;
    }

    /* =====================================================
       29. CREATE COMPLETE STORAGE
    ===================================================== */

    async function createEncryptedStorage(githubToken, password) {

        const encryptedPassword = await encryptPassword(password);

        const encryptionKey = generateEncryptionKey();

        const encryptedKey = await encryptEncryptionKey(
            encryptionKey,
            password
        );

        const encryptedToken = await encryptGitHubToken(
            githubToken,
            encryptionKey
        );

        await testEncryption(
            password,
            encryptionKey,
            encryptedPassword,
            encryptedKey,
            encryptedToken,
            githubToken
        );

        const storage = {

            version: 2,

            algorithm: "AES-256-GCM",

            kdf: "PBKDF2-SHA256",

            iterations: ITERATIONS,

            encryptedPassword: encryptedPassword,

            encryptedKey: encryptedKey,

            encryptedToken: encryptedToken,

            createdAt: new Date().toISOString()
        };

        if (!validateStorageStructure(storage)) {
            throw new Error("Generated storage structure is invalid.");
        }

        return {
            storage: storage,
            content: JSON.stringify(storage, null, 4)
        };
    }

    /* =====================================================
       30. REQUEST GITHUB TOKEN
    ===================================================== */

    function requestGitHubToken() {

        const token = prompt(
            "GITHUB ACCESS TOKEN\n\nEnter your GitHub access token."
        );

        if (token === null || !token.trim()) {
            throw new Error("GitHub access token is required.");
        }

        return token.trim();
    }

    /* =====================================================
       31. REQUEST PASSWORD
    ===================================================== */

    function requestEncryptionPassword() {

        const password = prompt(
            "CREATE ENCRYPTION PASSWORD\n\n" +
            "Minimum 12 characters.\n\n" +
            "Create your encryption password."
        );

        if (password === null) {
            throw new Error("Password entry cancelled.");
        }

        if (password.length < MIN_PASSWORD_LENGTH) {
            throw new Error("Password must contain at least 12 characters.");
        }

        const confirmation = prompt(
            "CONFIRM ENCRYPTION PASSWORD\n\n" +
            "Enter your encryption password again."
        );

        if (confirmation === null) {
            throw new Error("Password confirmation cancelled.");
        }

        if (password !== confirmation) {
            throw new Error("Passwords do not match.");
        }

        return password;
    }

    /* =====================================================
       32. SAVE STORAGE FILE
    ===================================================== */

    async function saveStorageFile(token, content, existingSha) {

        const bytes = new TextEncoder().encode(content);

        const body = {
            message: "Save encrypted GitHub credentials",
            content: encodeBase64(bytes),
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
       33. VERIFY SAVED FILE
    ===================================================== */

    async function verifySavedStorage(token, expectedStorage) {

        const savedFile = await readStorageFile(token);

        const validation = validateCompleteStorage(savedFile);

        if (!validation.valid) {
            throw new Error(
                "Saved file verification failed: " + validation.reason
            );
        }

        const actual = savedFile.storage;

        if (
            JSON.stringify(actual) !== JSON.stringify(expectedStorage)
        ) {
            throw new Error("Saved encrypted data does not match uploaded data.");
        }

        // Also verify that the saved credentials can be decrypted.

        const password = await decryptPassword(actual.encryptedPassword);

        const aesKey = await decryptEncryptionKey(
            actual.encryptedKey,
            password
        );

        const tokenValue = await decryptGitHubToken(
            actual.encryptedToken,
            aesKey
        );

        if (!tokenValue) {
            throw new Error("Saved token decryption verification failed.");
        }

        return {
            verified: true,
            fileExists: true,
            jsonValid: true,
            formattingValid: true,
            passwordValid: true,
            keyValid: true,
            tokenValid: true,
            size: savedFile.size,
            sha: savedFile.sha,
            path: FILE_PATH
        };
    }

    /* =====================================================
       34. REPAIR / CREATE STORAGE
    ===================================================== */

    async function repairStorage(token, existing) {

        const password = requestEncryptionPassword();

        console.log("Generating encrypted credentials...");

        const generated = await createEncryptedStorage(
            token,
            password
        );

        if (
            !validateJSONFormatting(
                generated.content,
                generated.storage
            )
        ) {
            throw new Error("Generated JSON formatting is invalid.");
        }

        console.log("Saving encrypted credentials to GitHub...");

        await saveStorageFile(
            token,
            generated.content,
            existing ? existing.sha : null
        );

        console.log("Verifying saved GitHub file...");

        return verifySavedStorage(
            token,
            generated.storage
        );
    }

    /* =====================================================
       35. MAIN STARTUP CHECK
    ===================================================== */

    async function checkGitHubEncryptionFile() {

        if (checkInProgress) {
            return null;
        }

        checkInProgress = true;

        window.githubEncryptionReady = false;

        try {

            let githubToken = null;
            let existing = null;

            /* STEP 1: PUBLIC FILE CHECK */

            try {
                existing = await readStorageFile(null);
            } catch (error) {

                if (
                    error.status !== 404 &&
                    error.status !== 401
                ) {
                    console.warn(
                        "Anonymous GitHub check failed:",
                        error.message
                    );
                }
            }

            /* STEP 2: VALIDATE EXISTING FILE */

            if (existing && existing.exists) {

                const validation = validateCompleteStorage(existing);

                if (validation.valid) {

                    window.githubEncryptionReady = true;

                    console.log("Encrypted GitHub storage is valid.");

                    return {
                        success: true,
                        verified: true,
                        repaired: false
                    };
                }

                console.warn(
                    "Storage requires updating:",
                    validation.reason
                );
            }

            /* STEP 3: REQUEST GITHUB TOKEN */

            githubToken = requestGitHubToken();

            await checkRepository(githubToken);

            /* STEP 4: AUTHENTICATED FILE CHECK */

            existing = await readStorageFile(githubToken);

            const validation = validateCompleteStorage(existing);

            if (validation.valid) {

                window.githubEncryptionReady = true;

                console.log("Authenticated storage verification successful.");

                return {
                    success: true,
                    verified: true,
                    repaired: false
                };
            }

            /* STEP 5: CREATE / REPAIR */

            const verification = await repairStorage(
                githubToken,
                existing
            );

            /* STEP 6: SUCCESS */

            window.githubEncryptionReady = true;

            console.log(
                "GitHub encryption storage successfully saved.",
                verification
            );

            return {
                success: true,
                verified: true,
                repaired: true,
                passwordSaved: true,
                keySaved: true,
                tokenSaved: true,
                formattingValid: true,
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
       36. GLOBAL FUNCTION
    ===================================================== */

    window.checkGitHubEncryptionFile =
        checkGitHubEncryptionFile;

    /* =====================================================
       37. AUTOMATIC STARTUP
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
