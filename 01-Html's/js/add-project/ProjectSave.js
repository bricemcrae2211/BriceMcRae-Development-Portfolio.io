
"use strict";

/* =========================================================
   PROJECT SAVE CONTROLLER

   AUTOMATIC PROJECT SAVE + AUTOMATIC CREDENTIAL DECRYPTION

   01. Load encrypted GitHub credential JSON.
   02. Retrieve the saved IndexedDB recovery key.
   03. Decrypt the saved encryption password.
   04. Decrypt the AES-256 encryption key.
   05. Decrypt the GitHub token.
   06. Collect all project information.
   07. Collect all images.
   08. Collect all videos.
   09. Collect all downloads.
   10. Upload all images.
   11. Upload all videos.
   12. Upload all downloads.
   13. Build project.json automatically.
   14. Add upload information to project.json.
   15. Upload project.json automatically.

   NO MANUAL PASSWORD ENTRY.
   NO MANUAL TOKEN ENTRY.
   NO MANUAL JSON CREATION.
========================================================= */

(() => {

    /* =====================================================
       01. GITHUB CREDENTIAL CONFIGURATION
    ===================================================== */

    const CREDENTIAL_OWNER = "bricemcrae2211";

    const CREDENTIAL_REPOSITORY =
        "BriceMcRae-Development-Portfolio.io";

    const CREDENTIAL_BRANCH = "main";

    const CREDENTIAL_FILE =
        "4ENCdata/github-token.enc";

    const CREDENTIAL_URL =
        "https://raw.githubusercontent.com/" +
        CREDENTIAL_OWNER + "/" +
        CREDENTIAL_REPOSITORY + "/" +
        CREDENTIAL_BRANCH + "/" +
        CREDENTIAL_FILE;

    /* =====================================================
       02. ENCRYPTION SETTINGS
    ===================================================== */

    const ENCRYPTION_ITERATIONS = 310000;

    const AES_KEY_LENGTH = 32;

    const SALT_LENGTH = 16;

    const IV_LENGTH = 12;

    const GCM_TAG_LENGTH = 16;

    /* =====================================================
       03. INDEXEDDB SETTINGS

       These must match the encryption controller.
    ===================================================== */

    const DATABASE_NAME =
        "GitHubEncryptionDatabase";

    const DATABASE_VERSION = 1;

    const OBJECT_STORE =
        "encryptionKeys";

    const DEVICE_KEY_NAME =
        "github-password-device-key";


    /* =====================================================
       04. SYSTEM ACCESS
    ===================================================== */

    function getSystem() {

        const S = window.ProjectSystem;

        if (!S) {
            throw new Error(
                "PROJECT CONFIG NOT LOADED: ProjectSystem is missing."
            );
        }

        if (!S.state) {
            throw new Error(
                "PROJECT STATE NOT FOUND."
            );
        }

        return S;
    }


    /* =====================================================
       05. CHECK MODULES
    ===================================================== */

    function checkModules(S) {

        const modules = [
            ["GitHub", S.github],
            ["Images", S.images],
            ["Videos", S.videos],
            ["Downloads", S.downloads],
            ["JSON Builder", S.jsonBuilder],
            ["Save Report", S.report]
        ];

        for (const [name, module] of modules) {

            if (!module) {
                throw new Error(
                    "PROJECT MODULE NOT FOUND: " + name
                );
            }
        }

        const functions = [
            [S.github, "uploadList"],
            [S.github, "uploadJSON"],
            [S.images, "collect"],
            [S.videos, "collect"],
            [S.downloads, "collect"],
            [S.jsonBuilder, "build"],
            [S.jsonBuilder, "clean"],
            [S.report, "create"],
            [S.report, "finish"],
            [S.report, "show"]
        ];

        for (const [module, name] of functions) {

            if (typeof module[name] !== "function") {
                throw new Error(
                    "PROJECT FUNCTION NOT FOUND: " + name
                );
            }
        }
    }


    /* =====================================================
       06. ERROR MESSAGE
    ===================================================== */

    function getErrorMessage(S, error) {

        if (typeof S?.errorMessage === "function") {
            return S.errorMessage(error);
        }

        return error?.message || String(error);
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

            throw new Error(
                "Encrypted credential contains invalid Base64 data."
            );
        }

        let binary;

        try {
            binary = atob(value);
        } catch (error) {
            throw new Error(
                "Could not decode encrypted credential Base64 data."
            );
        }

        const bytes = new Uint8Array(binary.length);

        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }

        return bytes;
    }


    /* =====================================================
       08. BASE64 ENCODING
    ===================================================== */

    function encodeBase64(bytes) {

        let binary = "";

        for (const byte of bytes) {
            binary += String.fromCharCode(byte);
        }

        return btoa(binary);
    }


    /* =====================================================
       09. OPEN INDEXEDDB
    ===================================================== */

    function openDeviceDatabase() {

        return new Promise((resolve, reject) => {

            if (!window.indexedDB) {

                reject(
                    new Error(
                        "IndexedDB is unavailable in this browser."
                    )
                );

                return;
            }

            const request = indexedDB.open(
                DATABASE_NAME,
                DATABASE_VERSION
            );

            request.onupgradeneeded = function () {

                const database = request.result;

                if (
                    !database.objectStoreNames.contains(
                        OBJECT_STORE
                    )
                ) {

                    database.createObjectStore(
                        OBJECT_STORE
                    );
                }
            };

            request.onsuccess = function () {

                resolve(request.result);
            };

            request.onerror = function () {

                reject(
                    request.error ||
                    new Error("Could not open credential database.")
                );
            };

            request.onblocked = function () {

                reject(
                    new Error(
                        "Credential database is blocked by another connection."
                    )
                );
            };
        });
    }


    /* =====================================================
       10. RETRIEVE AUTOMATIC RECOVERY KEY
    ===================================================== */

    async function getDeviceKey() {

        const database =
            await openDeviceDatabase();

        return new Promise((resolve, reject) => {

            if (
                !database.objectStoreNames.contains(
                    OBJECT_STORE
                )
            ) {

                database.close();

                reject(
                    new Error(
                        "IndexedDB recovery key store was not found."
                    )
                );

                return;
            }

            let transaction;

            try {

                transaction = database.transaction(
                    OBJECT_STORE,
                    "readonly"
                );

            } catch (error) {

                database.close();
                reject(error);
                return;
            }

            const request = transaction
                .objectStore(OBJECT_STORE)
                .get(DEVICE_KEY_NAME);

            request.onsuccess = function () {

                const key = request.result || null;

                database.close();

                if (!key) {

                    reject(
                        new Error(
                            "Automatic recovery key not found. " +
                            "The encryption controller must first save " +
                            "github-password-device-key in this browser " +
                            "and website origin."
                        )
                    );

                    return;
                }

                if (
                    key.type !== "secret" ||
                    key.algorithm?.name !== "AES-GCM" ||
                    !Array.from(key.usages || []).includes("decrypt")
                ) {

                    reject(
                        new Error(
                            "Saved recovery key is not a valid AES-GCM decryption key."
                        )
                    );

                    return;
                }

                resolve(key);
            };

            request.onerror = function () {

                database.close();

                reject(
                    request.error ||
                    new Error("Could not retrieve the recovery key.")
                );
            };
        });
    }


    /* =====================================================
       11. LOAD ENCRYPTED GITHUB JSON
    ===================================================== */

    async function loadEncryptedStorage() {

        console.log(
            "[PROJECT SAVE] LOADING ENCRYPTED GITHUB CREDENTIALS"
        );

        const response = await fetch(
            CREDENTIAL_URL,
            {
                method: "GET",
                cache: "no-store"
            }
        );

        if (!response.ok) {

            throw new Error(
                "Encrypted GitHub credential JSON could not be loaded. " +
                "HTTP " + response.status
            );
        }

        let storage;

        try {

            storage = await response.json();

        } catch (error) {

            throw new Error(
                "GitHub credential file is not valid JSON."
            );
        }

        if (
            !storage ||
            typeof storage !== "object" ||
            Array.isArray(storage)
        ) {

            throw new Error(
                "GitHub credential storage is not a valid JSON object."
            );
        }

        return storage;
    }


    /* =====================================================
       12. VALIDATE ENCRYPTED JSON STRUCTURE
    ===================================================== */

    function validateEncryptedStorage(storage) {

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

            throw new Error(
                "Encrypted credential JSON has an unexpected number of root fields."
            );
        }

        for (const field of requiredFields) {

            if (
                !Object.prototype.hasOwnProperty.call(
                    storage,
                    field
                )
            ) {

                throw new Error(
                    "Encrypted credential JSON is missing field: " + field
                );
            }
        }

        if (
            storage.version !== 2 ||
            storage.algorithm !== "AES-256-GCM" ||
            storage.kdf !== "PBKDF2-SHA256" ||
            storage.iterations !== ENCRYPTION_ITERATIONS
        ) {

            throw new Error(
                "Unsupported encryption format, version, or iteration count."
            );
        }

        if (
            !storage.encryptedPassword ||
            storage.encryptedPassword.algorithm !== "AES-256-GCM"
        ) {

            throw new Error(
                "Encrypted password structure is invalid."
            );
        }

        if (
            !storage.encryptedKey ||
            storage.encryptedKey.algorithm !== "AES-256-GCM" ||
            storage.encryptedKey.kdf !== "PBKDF2-SHA256" ||
            storage.encryptedKey.iterations !== ENCRYPTION_ITERATIONS
        ) {

            throw new Error(
                "Encrypted AES key structure is invalid."
            );
        }

        if (
            !storage.encryptedToken ||
            storage.encryptedToken.algorithm !== "AES-256-GCM"
        ) {

            throw new Error(
                "Encrypted GitHub token structure is invalid."
            );
        }

        const passwordIV =
            decodeBase64(storage.encryptedPassword.iv);

        const passwordCiphertext =
            decodeBase64(storage.encryptedPassword.ciphertext);

        const salt =
            decodeBase64(storage.encryptedKey.salt);

        const keyIV =
            decodeBase64(storage.encryptedKey.iv);

        const keyCiphertext =
            decodeBase64(storage.encryptedKey.ciphertext);

        const tokenIV =
            decodeBase64(storage.encryptedToken.iv);

        const tokenCiphertext =
            decodeBase64(storage.encryptedToken.ciphertext);

        if (
            passwordIV.length !== IV_LENGTH ||
            passwordCiphertext.length <= GCM_TAG_LENGTH
        ) {

            throw new Error(
                "Encrypted password data has invalid lengths."
            );
        }

        if (
            salt.length !== SALT_LENGTH ||
            keyIV.length !== IV_LENGTH ||
            keyCiphertext.length !==
                AES_KEY_LENGTH + GCM_TAG_LENGTH
        ) {

            throw new Error(
                "Encrypted AES key data has invalid lengths."
            );
        }

        if (
            tokenIV.length !== IV_LENGTH ||
            tokenCiphertext.length <= GCM_TAG_LENGTH
        ) {

            throw new Error(
                "Encrypted GitHub token data has invalid lengths."
            );
        }

        if (
            typeof storage.createdAt !== "string" ||
            !Number.isFinite(Date.parse(storage.createdAt))
        ) {

            throw new Error(
                "Encrypted credential creation timestamp is invalid."
            );
        }

        return true;
    }


    /* =====================================================
       13. DECRYPT SAVED PASSWORD
    ===================================================== */

    async function decryptSavedPassword(
        encryptedPassword,
        deviceKey
    ) {

        const decrypted = await crypto.subtle.decrypt(

            {
                name: "AES-GCM",

                iv: decodeBase64(
                    encryptedPassword.iv
                ),

                tagLength: GCM_TAG_LENGTH * 8
            },

            deviceKey,

            decodeBase64(
                encryptedPassword.ciphertext
            )
        );

        const password =
            new TextDecoder().decode(decrypted);

        if (!password || !password.trim()) {

            throw new Error(
                "Automatically recovered encryption password is empty."
            );
        }

        return password;
    }


    /* =====================================================
       14. DERIVE PASSWORD DECRYPTION KEY
    ===================================================== */

    async function derivePasswordKey(
        password,
        salt
    ) {

        const material =
            await crypto.subtle.importKey(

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

                iterations: ENCRYPTION_ITERATIONS,

                hash: "SHA-256"
            },

            material,

            {
                name: "AES-GCM",

                length: 256
            },

            false,

            ["decrypt"]
        );
    }


    /* =====================================================
       15. DECRYPT AES-256 KEY
    ===================================================== */

    async function decryptAESKey(
        encryptedKey,
        password
    ) {

        const salt = decodeBase64(
            encryptedKey.salt
        );

        const passwordKey =
            await derivePasswordKey(
                password,
                salt
            );

        const decrypted =
            await crypto.subtle.decrypt(

                {
                    name: "AES-GCM",

                    iv: decodeBase64(
                        encryptedKey.iv
                    ),

                    tagLength: GCM_TAG_LENGTH * 8
                },

                passwordKey,

                decodeBase64(
                    encryptedKey.ciphertext
                )
            );

        const keyBytes =
            new Uint8Array(decrypted);

        if (keyBytes.length !== AES_KEY_LENGTH) {

            throw new Error(
                "Decrypted AES key does not contain exactly 256 bits."
            );
        }

        return keyBytes;
    }


    /* =====================================================
       16. DECRYPT GITHUB TOKEN
    ===================================================== */

    async function decryptGitHubToken(
        encryptedToken,
        aesKeyBytes
    ) {

        const aesKey =
            await crypto.subtle.importKey(

                "raw",

                aesKeyBytes,

                {
                    name: "AES-GCM"
                },

                false,

                ["decrypt"]
            );

        const decrypted =
            await crypto.subtle.decrypt(

                {
                    name: "AES-GCM",

                    iv: decodeBase64(
                        encryptedToken.iv
                    ),

                    tagLength: GCM_TAG_LENGTH * 8
                },

                aesKey,

                decodeBase64(
                    encryptedToken.ciphertext
                )
            );

        const token =
            new TextDecoder().decode(decrypted);

        if (!token || !token.trim()) {

            throw new Error(
                "Decrypted GitHub token is empty."
            );
        }

        return token;
    }


    /* =====================================================
       17. AUTOMATIC GITHUB TOKEN RECOVERY

       This replaces S.github.getToken().

       The password, AES key, and token are decrypted
       automatically. Nothing is requested from the user.
    ===================================================== */

    async function getAutomaticGitHubToken() {

        if (!window.crypto || !crypto.subtle) {

            throw new Error(
                "Web Crypto is unavailable. Run the website over HTTPS or localhost."
            );
        }

        console.log(
            "[PROJECT SAVE] STEP 1: LOADING ENCRYPTED CREDENTIALS"
        );

        const storage =
            await loadEncryptedStorage();

        console.log(
            "[PROJECT SAVE] STEP 2: VALIDATING CREDENTIAL STRUCTURE"
        );

        validateEncryptedStorage(storage);

        console.log(
            "[PROJECT SAVE] STEP 3: RETRIEVING AUTOMATIC RECOVERY KEY"
        );

        const deviceKey =
            await getDeviceKey();

        console.log(
            "[PROJECT SAVE] STEP 4: DECRYPTING SAVED PASSWORD"
        );

        const password =
            await decryptSavedPassword(
                storage.encryptedPassword,
                deviceKey
            );

        console.log(
            "[PROJECT SAVE] STEP 5: DECRYPTING AES-256 KEY"
        );

        const aesKeyBytes =
            await decryptAESKey(
                storage.encryptedKey,
                password
            );

        console.log(
            "[PROJECT SAVE] STEP 6: DECRYPTING GITHUB TOKEN"
        );

        const githubToken =
            await decryptGitHubToken(
                storage.encryptedToken,
                aesKeyBytes
            );

        console.log(
            "[PROJECT SAVE] AUTOMATIC CREDENTIAL DECRYPTION SUCCESSFUL"
        );

        /* DO NOT LOG OR STORE PLAINTEXT CREDENTIALS */

        return githubToken;
    }


    /* =====================================================
       18. PROJECT TITLE
    ===================================================== */

    function titleOf(S, state, collected) {

        const p = collected.projectInformation || {};
        const f = p.formInformation || {};
        const fields = collected.formFields || {};

        const value =
            f.projectTitle ||
            fields.projectTitle ||
            fields.projectName ||
            p.projectTitle ||
            p.title ||
            p.name;

        if (!value) {

            state.report.warnings.push(
                "Project title was missing. Folder name set to Untitled Project."
            );
        }

        return typeof S.safeName === "function"
            ? S.safeName(value || "Untitled Project")
            : String(value || "Untitled Project")
                .trim()
                .replace(/[<>:"/\\|?*]/g, "_");
    }


    /* =====================================================
       19. FALLBACK COLLECTION
    ===================================================== */

    function fallbackCollection() {

        return {

            projectInformation: {},

            formFields: {},

            images: {
                files: []
            },

            videos: {
                structure: {
                    allVideos: [],
                    mainVideo: [],
                    total: 0
                }
            },

            archives: {
                files: []
            },

            downloads: {
                files: [],
                links: []
            },

            totals: {}
        };
    }


    /* =====================================================
       20. COLLECT PROJECT INFORMATION
    ===================================================== */

    function collectInformation(state) {

        let collected = null;

        const collector =
            window.ProjectInformationCollector;

        if (collector) {

            try {

                if (typeof collector.refresh === "function") {
                    collected = collector.refresh();
                }

            } catch (error) {

                state.report.warnings.push(
                    "Collector refresh failed: " +
                    getErrorMessage(null, error)
                );
            }

            if (!collected) {

                try {

                    if (typeof collector.collect === "function") {
                        collected = collector.collect();
                    }

                } catch (error) {

                    state.report.warnings.push(
                        "Collector failed: " +
                        getErrorMessage(null, error)
                    );
                }
            }
        }

        if (!collected || typeof collected !== "object") {

            collected = fallbackCollection();

            state.report.warnings.push(
                "Normal collector unavailable. Fallback collection used."
            );
        }

        return collected;
    }


    /* =====================================================
       21. SECTION 03 IMAGE DATA
    ===================================================== */

    function collectSection03Images(collected, state) {

        const section =
            window.ProjectImageSection;

        if (!section || typeof section.getData !== "function") {

            state.report.warnings.push(
                "Section 03 image API was not available."
            );

            return;
        }

        const data = section.getData();

        if (!data) {
            return;
        }

        if (!collected.images) {
            collected.images = { files: [] };
        }

        if (!Array.isArray(collected.images.files)) {
            collected.images.files = [];
        }

        const records = collected.images.files;

        /* COVER IMAGE */

        if (data.cover) {

            const exists = records.some(item =>
                item.file === data.cover
            );

            if (!exists) {

                records.push({

                    inputId: "projectImage",

                    inputName: "projectImage",

                    name: data.cover.name,

                    file: data.cover,

                    category: "cover",

                    folder: "cover images",

                    path: "images/cover images"

                });
            }
        }

        /* ALL SCREENSHOTS */

        for (
            let i = 0;
            i < (data.screenshots || []).length;
            i++
        ) {

            const screenshot =
                data.screenshots[i];

            const exists = records.some(item =>
                item.screenshotId === screenshot.id &&
                item.file === screenshot.file
            );

            if (exists) {
                continue;
            }

            records.push({

                inputId: "screenshots",

                inputName: "screenshots",

                name: screenshot.file?.name ||
                    `screenshot_${i + 1}.png`,

                file: screenshot.file || null,

                screenshotId: screenshot.id,

                title: screenshot.title ||
                    `Screenshot ${i + 1}`,

                tags: screenshot.tags || "",

                description: screenshot.description || "",

                category: "screenshots",

                folder: "screenshots",

                path: "images/screenshots"

            });
        }

        console.log(
            "[PROJECT SAVE] SECTION 03 IMAGES",
            {
                coverFound: Boolean(data.cover),
                screenshotsFound:
                    (data.screenshots || []).length,
                totalImageRecords: records.length
            }
        );
    }


    /* =====================================================
       22. COLLECT FILE CATEGORY
    ===================================================== */

    function collectFiles(
        S,
        state,
        module,
        label,
        collected
    ) {

        try {

            const files = module.collect(
                collected,
                state.report
            );

            if (!Array.isArray(files)) {

                throw new Error(
                    label + " collector did not return an array."
                );
            }

            console.log(
                "[PROJECT SAVE] " +
                label.toUpperCase() +
                " FILES:",
                files.length,
                files
            );

            return files;

        } catch (error) {

            const message =
                label + " collection failed: " +
                getErrorMessage(S, error);

            state.report.warnings.push(message);

            if (typeof S.report.fail === "function") {

                S.report.fail(
                    state.report,
                    label.toUpperCase() + " COLLECTION",
                    label + " collection",
                    error
                );
            }

            throw error;
        }
    }


    /* =====================================================
       23. UPLOAD FILE CATEGORY
    ===================================================== */

    async function uploadFiles(
        S,
        state,
        files,
        label,
        token
    ) {

        try {

            const result = await S.github.uploadList(
                files,
                label,
                token
            );

            if (!Array.isArray(result)) {

                throw new Error(
                    label + " upload returned an invalid result."
                );
            }

            return result;

        } catch (error) {

            const message =
                label + " upload failed: " +
                getErrorMessage(S, error);

            state.report.warnings.push(message);

            if (typeof S.report.fail === "function") {

                S.report.fail(
                    state.report,
                    label.toUpperCase() + " UPLOAD",
                    label + " upload",
                    error
                );
            }

            throw error;
        }
    }


    /* =====================================================
       24. BUILD PROJECT JSON AUTOMATICALLY
    ===================================================== */

    function buildProjectJSON(
        S,
        collected,
        media,
        state
    ) {

        console.log(
            "[PROJECT SAVE] BUILDING PROJECT JSON"
        );

        const projectJSON =
            S.jsonBuilder.build(
                collected,
                media
            );

        if (
            !projectJSON ||
            typeof projectJSON !== "object"
        ) {

            throw new Error(
                "PROJECT JSON COULD NOT BE GENERATED."
            );
        }

        /* VERIFY JSON CAN BE SERIALIZED */

        const jsonText = JSON.stringify(
            projectJSON,
            null,
            4
        );

        if (!jsonText) {

            throw new Error(
                "PROJECT JSON COULD NOT BE CONVERTED TO TEXT."
            );
        }

        /* ATTACH SAVE REPORT */

        projectJSON.saveReport =
            S.jsonBuilder.clean(
                state.report
            );

        /* VERIFY FINAL JSON */

        JSON.stringify(
            projectJSON,
            null,
            4
        );

        console.log(
            "[PROJECT SAVE] PROJECT JSON GENERATED",
            projectJSON
        );

        return projectJSON;
    }


    /* =====================================================
       25. UPLOAD GENERATED PROJECT JSON
    ===================================================== */

    async function uploadProjectJSON(
        S,
        projectJSON,
        token,
        state
    ) {

        if (!projectJSON) {

            throw new Error(
                "PROJECT JSON DOES NOT EXIST. UPLOAD CANCELLED."
            );
        }

        state.report.projectJSON.attempted = true;

        console.log(
            "[PROJECT SAVE] AUTOMATICALLY UPLOADING PROJECT JSON"
        );

        const result = await S.github.uploadJSON(
            projectJSON,
            token
        );

        if (
            state.report.projectJSON.saved !== true
        ) {

            throw new Error(
                "GitHub did not confirm that project.json was saved."
            );
        }

        console.log(
            "[PROJECT SAVE] PROJECT JSON UPLOAD COMPLETE",
            state.report.projectJSON
        );

        return result;
    }


    /* =====================================================
       26. MAIN SAVE FUNCTION
    ===================================================== */

    async function saveProject() {

        let S;

        let state;

        let collected = null;

        let projectJSON = null;

        try {

            S = getSystem();

            state = S.state;

            if (state.saving) {

                alert(
                    "A project save is already running."
                );

                return {
                    success: false,
                    error: "A project save is already running."
                };
            }

            state.saving = true;

            state.uploadedFiles = [];

            state.report = S.report.create();

            /* CHECK MODULES */

            checkModules(S);

            console.log(
                "[PROJECT SAVE] STARTING AUTOMATIC PROJECT SAVE"
            );

            /* STOP COLLECTOR TIMER */

            if (state.timer) {

                clearTimeout(state.timer);

                state.timer = null;
            }

            /* COLLECT ALL INFORMATION */

            collected =
                collectInformation(state);

            /* COLLECT SECTION 03 IMAGES */

            collectSection03Images(
                collected,
                state
            );

            state.information = collected;

            window.ProjectCollectedInformation =
                collected;

            /* PROJECT TITLE */

            state.projectTitle =
                titleOf(
                    S,
                    state,
                    collected
                );

            state.report.project =
                state.projectTitle;

            /* =================================================
               AUTOMATIC GITHUB CREDENTIAL DECRYPTION

               No password prompt.
               No manual token entry.
               No call to S.github.getToken().
            ================================================= */

            console.log(
                "[PROJECT SAVE] AUTOMATICALLY RECOVERING GITHUB TOKEN"
            );

            const token =
                await getAutomaticGitHubToken();

            if (!token) {

                throw new Error(
                    "Automatic GitHub token recovery returned an empty token."
                );
            }

            console.log(
                "[PROJECT SAVE] GITHUB TOKEN RECOVERED SUCCESSFULLY"
            );

            /* COLLECT ALL IMAGES */

            const imageFiles = collectFiles(
                S,
                state,
                S.images,
                "Image",
                collected
            );

            /* COLLECT ALL VIDEOS */

            const videoFiles = collectFiles(
                S,
                state,
                S.videos,
                "Video",
                collected
            );

            /* COLLECT ALL DOWNLOADS */

            const downloadFiles = collectFiles(
                S,
                state,
                S.downloads,
                "Download",
                collected
            );

            console.log(
                "[PROJECT SAVE] COLLECTION COMPLETE",
                {
                    images: imageFiles.length,
                    videos: videoFiles.length,
                    downloads: downloadFiles.length
                }
            );

            /* UPLOAD ALL IMAGES */

            const uploadedImages =
                await uploadFiles(
                    S,
                    state,
                    imageFiles,
                    "IMAGE",
                    token
                );

            /* UPLOAD ALL VIDEOS */

            const uploadedVideos =
                await uploadFiles(
                    S,
                    state,
                    videoFiles,
                    "VIDEO",
                    token
                );

            /* UPLOAD ALL DOWNLOADS */

            const uploadedDownloads =
                await uploadFiles(
                    S,
                    state,
                    downloadFiles,
                    "DOWNLOAD / ARCHIVE",
                    token
                );

            /* BUILD MEDIA INFORMATION */

            const media = {

                imageFiles,

                videoFiles,

                downloadFiles,

                uploadedImages,

                uploadedVideos,

                uploadedDownloads

            };

            /* GENERATE JSON AUTOMATICALLY */

            projectJSON =
                buildProjectJSON(
                    S,
                    collected,
                    media,
                    state
                );

            /* UPLOAD GENERATED JSON AUTOMATICALLY */

            await uploadProjectJSON(
                S,
                projectJSON,
                token,
                state
            );

            /* FINISH REPORT */

            S.report.finish();

            /* FINAL RESULT */

            const result = {

                success:
                    state.report.projectJSON.saved === true,

                complete:
                    state.report.status === "FULLY SAVED",

                report: state.report,

                projectJSON,

                collected,

                uploaded: {

                    images: uploadedImages,

                    videos: uploadedVideos,

                    downloads: uploadedDownloads

                }

            };

            window.ProjectLastSave = result;

            window.ProjectLastSaveReport =
                state.report;

            console.log(
                "[PROJECT SAVE] AUTOMATIC SAVE FINISHED",
                result
            );

            S.report.show();

            return result;

        } catch (error) {

            console.error(
                "[PROJECT SAVE] SAVE ERROR",
                error
            );

            if (state?.report) {

                state.report.warnings.push(
                    "Save system error: " +
                    getErrorMessage(S, error)
                );

                if (!state.report.projectJSON.saved) {

                    state.report.projectJSON.error =
                        getErrorMessage(S, error);
                }

                try {

                    S.report.finish();

                    S.report.show();

                } catch (reportError) {

                    console.error(
                        "[PROJECT SAVE] REPORT ERROR",
                        reportError
                    );
                }
            }

            const result = {

                success: false,

                complete: false,

                error: getErrorMessage(S, error),

                report: state?.report || null,

                collected,

                projectJSON

            };

            window.ProjectLastSave = result;

            window.ProjectLastSaveReport =
                state?.report || null;

            return result;

        } finally {

            if (state) {
                state.saving = false;
            }
        }
    }


    /* =====================================================
       27. PUBLIC API
    ===================================================== */

    window.ProjectSave = Object.freeze({

        saveProject,

        collectInformation: () => {
            return window.ProjectInformationCollector?.refresh?.();
        },

        buildProjectJSON: (...args) => {

            const S = getSystem();

            return S.jsonBuilder.build(...args);
        },

        collectImages: (...args) => {

            const S = getSystem();

            return S.images.collect(...args);
        },

        collectVideos: (...args) => {

            const S = getSystem();

            return S.videos.collect(...args);
        },

        collectDownloads: (...args) => {

            const S = getSystem();

            return S.downloads.collect(...args);
        },

        isSaving: () => {
            return Boolean(
                window.ProjectSystem?.state?.saving
            );
        },

        getUploadedFiles: () => {

            return [
                ...(window.ProjectSystem?.state?.uploadedFiles || [])
            ];
        },

        getSaveReport: () => {
            return window.ProjectSystem?.state?.report || null;
        },

        getConfig: () => {

            const S = getSystem();

            return { ...S.config };
        }

    });


    /* =====================================================
       28. BACKWARD COMPATIBILITY
    ===================================================== */

    window.saveProject = saveProject;

    if (window.ProjectSystem) {
        window.ProjectSystem.saveProject = saveProject;
    }


    /* =====================================================
       29. READY
    ===================================================== */

    console.log(
        "[PROJECT SAVE CONTROLLER] LOADED"
    );

    console.log(
        "[PROJECT SAVE CONTROLLER] AUTOMATIC CREDENTIAL DECRYPTION READY"
    );

    console.log(
        "[PROJECT SAVE CONTROLLER] AUTOMATIC JSON GENERATION READY"
    );

    console.log(
        "[PROJECT SAVE CONTROLLER] AUTOMATIC GITHUB JSON UPLOAD READY"
    );

})();
