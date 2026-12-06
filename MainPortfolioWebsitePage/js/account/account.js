
"use strict";

/* =========================================
   ADMIN SETUP CONFIGURATION
========================================= */

const ADMIN_CONFIG = {
    owner: "bricemcrae2211",
    repository: "BriceMcRae-Development-Portfolio.io",
    branch: "main",
    passwordFile: "data/admin-password-encrypted.json"
};

const GITHUB_API =
    `https://api.github.com/repos/${ADMIN_CONFIG.owner}/${ADMIN_CONFIG.repository}`;

const GITHUB_FILE_URL =
    `https://github.com/${ADMIN_CONFIG.owner}/${ADMIN_CONFIG.repository}/blob/${ADMIN_CONFIG.branch}/${ADMIN_CONFIG.passwordFile}`;

const RAW_PASSWORD_URL =
    `https://raw.githubusercontent.com/${ADMIN_CONFIG.owner}/${ADMIN_CONFIG.repository}/${ADMIN_CONFIG.branch}/${ADMIN_CONFIG.passwordFile}`;

let githubToken = "";


/* =========================================
   REQUEST GITHUB TOKEN
========================================= */

function requestGitHubToken() {

    while (!githubToken) {

        const token = prompt(
            "Enter your GitHub access token:"
        );

        if (token === null) {
            throw new Error("GitHub token entry cancelled.");
        }

        if (!token.trim()) {

            alert("GitHub token is required.");

            continue;
        }

        githubToken = token.trim();
    }
}


/* =========================================
   REQUEST ADMIN PASSWORD
========================================= */

function requestAdminPassword() {

    while (true) {

        const password = prompt(
            "CREATE ADMIN PASSWORD\n\nMinimum 8 characters:"
        );

        if (password === null) {
            throw new Error("Password creation cancelled.");
        }

        if (password.length < 8) {

            alert("Password must contain at least 8 characters.");

            continue;
        }

        const confirmation = prompt(
            "CONFIRM ADMIN PASSWORD:"
        );

        if (confirmation === null) {
            throw new Error("Password confirmation cancelled.");
        }

        if (password !== confirmation) {

            alert("Passwords do not match.");

            continue;
        }

        return password;
    }
}


/* =========================================
   GITHUB REQUEST
========================================= */

async function githubRequest(url, options = {}) {

    const response = await fetch(url, {

        ...options,

        headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${githubToken}`,
            "X-GitHub-Api-Version": "2022-11-28",
            ...options.headers
        },

        cache: "no-store"
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {

        throw new Error(
            `HTTP ${response.status}: ` +
            (result.message || "GitHub request failed.")
        );
    }

    return result;
}


/* =========================================
   CHECK RAW PASSWORD FILE

   NO TOKEN REQUIRED FOR PUBLIC REPOSITORIES.

   Returns:
   - true  = Valid password file.
   - false = Missing or invalid password file.

========================================= */

async function checkExistingPasswordFile() {

    let response;

    try {

        response = await fetch(RAW_PASSWORD_URL, {

            method: "GET",

            headers: {
                Accept: "application/json"
            },

            cache: "no-store"

        });

    } catch (error) {

        throw new Error(
            "Could not connect to raw GitHub password file: " +
            error.message
        );
    }

    /* =====================================
       FILE DOES NOT EXIST
    ===================================== */

    if (response.status === 404) {

        return false;
    }

    /* =====================================
       OTHER HTTP ERRORS
    ===================================== */

    if (!response.ok) {

        throw new Error(
            `Could not check password file. HTTP ${response.status}.`
        );
    }

    /* =====================================
       READ RAW JSON
    ===================================== */

    let data;

    try {

        data = await response.json();

    } catch {

        return false;
    }

    /* =====================================
       VALIDATE RAW JSON
    ===================================== */

    return validateEncryptedPassword(data);
}


/* =========================================
   VALIDATE PASSWORD FILE
========================================= */

function validateEncryptedPassword(data) {

    return Boolean(

        data &&

        data.version === 1 &&

        data.password &&

        data.password.algorithm === "PBKDF2-SHA256" &&

        data.password.iterations === 310000 &&

        Array.isArray(data.password.salt) &&

        data.password.salt.length === 16 &&

        data.password.salt.every(
            value =>
                Number.isInteger(value) &&
                value >= 0 &&
                value <= 255
        ) &&

        Array.isArray(data.password.hash) &&

        data.password.hash.length === 32 &&

        data.password.hash.every(
            value =>
                Number.isInteger(value) &&
                value >= 0 &&
                value <= 255
        )
    );
}


/* =========================================
   DECODE PASSWORD FILE
========================================= */

function decodePasswordFile(file) {

    try {

        if (
            !file ||
            typeof file.content !== "string"
        ) {
            return null;
        }

        const binary = atob(
            file.content.replace(/\s/g, "")
        );

        const bytes = Uint8Array.from(
            binary,
            character => character.charCodeAt(0)
        );

        return JSON.parse(
            new TextDecoder().decode(bytes)
        );

    } catch {

        return null;
    }
}


/* =========================================
   VALIDATE REPOSITORY
========================================= */

async function validateRepository() {

    const repository = await githubRequest(
        GITHUB_API
    );

    if (
        repository.full_name.toLowerCase() !==
        `${ADMIN_CONFIG.owner}/${ADMIN_CONFIG.repository}`.toLowerCase()
    ) {

        throw new Error(
            "GitHub repository validation failed."
        );
    }
}


/* =========================================
   LOAD PASSWORD FILE WITH TOKEN
========================================= */

async function loadPasswordFile() {

    const url =
        `${GITHUB_API}/contents/${ADMIN_CONFIG.passwordFile}` +
        `?ref=${ADMIN_CONFIG.branch}`;

    const response = await fetch(url, {

        headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${githubToken}`,
            "X-GitHub-Api-Version": "2022-11-28"
        },

        cache: "no-store"
    });

    if (response.status === 404) {
        return null;
    }

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {

        throw new Error(
            `Could not load password file. HTTP ${response.status}: ` +
            (result.message || "Unknown error.")
        );
    }

    return result;
}


/* =========================================
   ENCRYPT PASSWORD
========================================= */

async function encryptPassword(password) {

    const salt = crypto.getRandomValues(
        new Uint8Array(16)
    );

    const key = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(password),
        "PBKDF2",
        false,
        ["deriveBits"]
    );

    const hash = await crypto.subtle.deriveBits(
        {
            name: "PBKDF2",
            salt: salt,
            iterations: 310000,
            hash: "SHA-256"
        },
        key,
        256
    );

    return {

        algorithm: "PBKDF2-SHA256",

        iterations: 310000,

        salt: Array.from(salt),

        hash: Array.from(
            new Uint8Array(hash)
        )
    };
}


/* =========================================
   SAVE PASSWORD FILE
========================================= */

async function savePasswordFile(password, existingFile) {

    const content = {

        version: 1,

        password: await encryptPassword(password),

        created: new Date().toISOString()
    };

    const bytes = new TextEncoder().encode(
        JSON.stringify(content, null, 4)
    );

    let binary = "";

    for (const byte of bytes) {

        binary += String.fromCharCode(byte);
    }

    const body = {

        message: "Create encrypted admin password",

        content: btoa(binary),

        branch: ADMIN_CONFIG.branch
    };

    if (existingFile && existingFile.sha) {

        body.sha = existingFile.sha;
    }

    return await githubRequest(

        `${GITHUB_API}/contents/${ADMIN_CONFIG.passwordFile}`,

        {
            method: "PUT",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify(body)
        }
    );
}


/* =========================================
   VERIFY SAVED PASSWORD FILE
========================================= */

async function verifySavedFile() {

    const file = await loadPasswordFile();

    if (!file) {

        throw new Error(
            "Saved password file was not found."
        );
    }

    const data = decodePasswordFile(file);

    if (!validateEncryptedPassword(data)) {

        throw new Error(
            "Saved password file failed verification."
        );
    }

    return true;
}


/* =========================================
   FAILURE MESSAGE
========================================= */

function showFailure(error) {

    alert(

        "ADMIN SETUP FAILED!\n\n" +

        error.message +

        "\n\nEXACT GITHUB FILE PATH USED:\n\n" +

        GITHUB_FILE_URL
    );
}


/* =========================================
   MAIN ADMIN SETUP

   EXECUTION ORDER:

   1. Fetch raw JSON.
   2. Validate JSON.
   3. If valid, STOP EVERYTHING.
   4. If invalid or missing, request token.
   5. Request admin password.
   6. Validate repository.
   7. Load current file SHA.
   8. Encrypt password.
   9. Save password.
   10. Verify saved password.

========================================= */

async function setupAdminPage() {

    try {

        /* =====================================
           STEP 1: CHECK RAW JSON FIRST
        ===================================== */

        const passwordFileIsValid =
            await checkExistingPasswordFile();


        /* =====================================
           STEP 2: VALID FILE = DO NOTHING

           No token.
           No password.
           No confirmation.
           No upload.
           No overwrite.
           No alerts.
        ===================================== */

        if (passwordFileIsValid) {

            return;
        }


        /* =====================================
           STEP 3: REQUEST TOKEN
        ===================================== */

        requestGitHubToken();


        /* =====================================
           STEP 4: REQUEST PASSWORD
        ===================================== */

        const password =
            requestAdminPassword();


        /* =====================================
           STEP 5: VALIDATE REPOSITORY
        ===================================== */

        await validateRepository();


        /* =====================================
           STEP 6: GET CURRENT FILE SHA
        ===================================== */

        const currentFile =
            await loadPasswordFile();


        /* =====================================
           STEP 7: SAVE ENCRYPTED PASSWORD
        ===================================== */

        await savePasswordFile(
            password,
            currentFile
        );


        /* =====================================
           STEP 8: VERIFY SAVED FILE
        ===================================== */

        await verifySavedFile();


        /* =====================================
           STEP 9: MARK SETUP COMPLETE
        ===================================== */

        sessionStorage.setItem(
            "adminPasswordConfigured",
            "true"
        );

    } catch (error) {

        sessionStorage.removeItem(
            "adminPasswordConfigured"
        );

        showFailure(error);
    }
}


/* =========================================
   RUN WHEN PAGE OPENS
========================================= */

document.addEventListener(
    "DOMContentLoaded",
    function() {

        setupAdminPage();

    }
);
