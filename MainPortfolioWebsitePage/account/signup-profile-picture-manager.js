
"use strict";

/* =====================================================
   ACCOUNT PROFILE FOLDER CREATOR

   PROCESS:
   01. Read account/account.json WITHOUT a token.
   02. Extract account IDs.
   03. Check every profile structure WITHOUT a token.
   04. Determine whether anything needs creating.
   05. If everything exists, finish immediately.
   06. If something is missing, retrieve GitHub token.
   07. Load local default image only if an image is missing.
   08. Create only missing files.

   IMPORTANT:
   - Existing images are NEVER overwritten.
   - Existing setup JSON files are NEVER overwritten.
   - No .gitkeep files are created.
   - No token is retrieved when no changes are needed.
   - No default image is loaded when no image is missing.
===================================================== */

import {
    OWNER,
    REPOSITORY,
    BRANCH,
    ACCOUNT_PATH,
    API_URL,
    GITHUB_API_BASE,
    GITHUB_API_VERSION,
    GITHUB_ACCEPT_HEADER
} from "../../js/account/account/signup-config.js";

import {
    requestGitHubToken
} from "../../js/account/account/signup-token-retriever.js";


/* =====================================================
   01. CONFIGURATION
===================================================== */

// TRUE = ENABLE ALL ALERTS
// FALSE = DISABLE ALL ALERTS

const DEBUG_ALERTS = false;

const PROFILE_ROOT = "account/profiles";

const PROFILE_IMAGE_FOLDER = "profile-picture";

const PROFILE_IMAGE_NAME = "profile-picture.png";

const PROFILE_SETUP_NAME = "profile-setup.json";


/*
    LOCAL DEFAULT IMAGE

    This JavaScript file is two folders below
    the account folder.

    ../../account/default-images/default-profile.png
*/

const DEFAULT_PROFILE_IMAGE_URL = new URL(
    "../../account/default-images/default-profile.png",
    import.meta.url
);


/* =====================================================
   02. RUNTIME DATA
===================================================== */

let githubToken = null;

let cachedDefaultImageBase64 = null;

const report = {

    accountsFound: 0,

    profilesCreated: 0,

    imagesCreated: 0,

    setupFilesCreated: 0,

    accountsAlreadyComplete: 0,

    accountsFailed: 0

};


/* =====================================================
   03. ALERT FUNCTIONS
===================================================== */

function showStatus(message) {

    if (!DEBUG_ALERTS) return;

    alert(
        "[PROFILE SETUP]\n\n" + message
    );

}


function showError(message) {

    if (!DEBUG_ALERTS) return;

    alert(
        "[PROFILE SETUP ERROR]\n\n" + message
    );

}


/* =====================================================
   04. PUBLIC GITHUB HEADERS

   Used for checking existing files.

   NO TOKEN REQUIRED FOR A PUBLIC REPOSITORY.
===================================================== */

function getPublicGitHubHeaders() {

    return {

        "Accept": GITHUB_ACCEPT_HEADER,

        "X-GitHub-Api-Version": GITHUB_API_VERSION

    };

}


/* =====================================================
   05. AUTHENTICATED GITHUB HEADERS

   Used only when creating missing files.
===================================================== */

function getAuthenticatedGitHubHeaders() {

    if (!githubToken) {

        throw new Error(
            "GitHub token has not been retrieved."
        );

    }

    return {

        "Authorization": "Bearer " + githubToken,

        "Accept": GITHUB_ACCEPT_HEADER,

        "X-GitHub-Api-Version": GITHUB_API_VERSION

    };

}


/* =====================================================
   06. BUILD GITHUB CONTENTS URL
===================================================== */

function buildContentsURL(path) {

    const encodedPath = path
        .split("/")
        .map(segment => encodeURIComponent(segment))
        .join("/");

    const base = GITHUB_API_BASE.replace(/\/+$/, "");

    return (
        base +
        "/" +
        encodedPath +
        "?ref=" +
        encodeURIComponent(BRANCH)
    );

}


/* =====================================================
   07. PUBLIC GITHUB GET REQUEST

   No token is used here.
===================================================== */

async function publicGitHubGet(url) {

    const response = await fetch(url, {

        method: "GET",

        headers: getPublicGitHubHeaders(),

        cache: "no-store"

    });

    return response;

}


/* =====================================================
   08. AUTHENTICATED GITHUB REQUEST
===================================================== */

async function authenticatedGitHubRequest(
    url,
    options = {}
) {

    const response = await fetch(url, {

        ...options,

        headers: {

            ...getAuthenticatedGitHubHeaders(),

            ...(options.headers || {})

        }

    });

    if (!response.ok) {

        const responseText = await response.text();

        throw new Error(
            "GitHub request failed.\n\n" +
            "HTTP Status: " + response.status + "\n" +
            "URL: " + url + "\n" +
            "Response: " + responseText
        );

    }

    return response;

}


/* =====================================================
   09. RETRIEVE TOKEN

   This function is called ONLY after missing
   profile files have been discovered.
===================================================== */

async function retrieveGitHubToken() {

    if (githubToken) {

        return githubToken;

    }

    showStatus(
        "Missing profile files were found.\n\n" +
        "Retrieving GitHub token so the missing files can be created..."
    );

    githubToken = await requestGitHubToken();

    if (!githubToken) {

        throw new Error(
            "GitHub token retrieval returned no token."
        );

    }

    console.log(
        "[PROFILE SETUP] GitHub token retrieved."
    );

    return githubToken;

}


/* =====================================================
   10. BASE64 TEXT DECODER
===================================================== */

function decodeBase64UTF8(base64) {

    const binary = atob(
        base64.replace(/\s/g, "")
    );

    const bytes = Uint8Array.from(
        binary,
        character => character.charCodeAt(0)
    );

    return new TextDecoder().decode(bytes);

}


/* =====================================================
   11. READ ACCOUNT JSON WITHOUT TOKEN
===================================================== */

async function readAccounts() {

    showStatus(
        "Reading account/account.json.\n\n" +
        "No GitHub token will be retrieved for this check."
    );

    const response = await publicGitHubGet(
        API_URL
    );

    if (!response.ok) {

        const responseText = await response.text();

        throw new Error(
            "Could not read account/account.json.\n\n" +
            "HTTP Status: " + response.status + "\n" +
            "URL: " + API_URL + "\n" +
            "Response: " + responseText +
            "\n\nIf the repository is private, an unauthenticated " +
            "check cannot read its contents."
        );

    }

    const fileData = await response.json();

    if (!fileData.content) {

        throw new Error(
            "The account JSON file did not contain readable content."
        );

    }

    const jsonText = decodeBase64UTF8(
        fileData.content
    );

    let accountData;

    try {

        accountData = JSON.parse(jsonText);

    } catch (error) {

        throw new Error(
            "Could not parse account/account.json.\n\n" +
            error.message
        );

    }

    if (
        !accountData ||
        !Array.isArray(accountData.accounts)
    ) {

        throw new Error(
            "account/account.json must contain an accounts array."
        );

    }

    return accountData.accounts;

}


/* =====================================================
   12. EXTRACT ACCOUNT IDS
===================================================== */

function extractAccountIDs(accounts) {

    const accountIDs = [];

    const seen = new Set();

    for (const account of accounts) {

        if (!account || !account.accountId) {

            continue;

        }

        const accountID = String(
            account.accountId
        ).trim();

        if (
            !/^[a-zA-Z0-9_-]+$/.test(accountID)
        ) {

            console.warn(
                "[PROFILE SETUP] Invalid account ID:",
                accountID
            );

            continue;

        }

        if (seen.has(accountID)) {

            continue;

        }

        seen.add(accountID);

        accountIDs.push(accountID);

    }

    return accountIDs;

}


/* =====================================================
   13. CHECK GITHUB FILE WITHOUT TOKEN

   200 = file exists
   404 = file missing

   Other errors are not treated as missing files.
===================================================== */

async function checkFileExists(path) {

    const url = buildContentsURL(path);

    const response = await publicGitHubGet(
        url
    );

    if (response.status === 404) {

        return false;

    }

    if (!response.ok) {

        const responseText = await response.text();

        throw new Error(
            "Could not check GitHub file.\n\n" +
            "HTTP Status: " + response.status + "\n" +
            "Path: " + path + "\n" +
            "Response: " + responseText
        );

    }

    return true;

}


/* =====================================================
   14. ENCODE TEXT AS BASE64
===================================================== */

function encodeTextBase64(text) {

    const bytes = new TextEncoder().encode(text);

    let binary = "";

    const chunkSize = 0x8000;

    for (
        let index = 0;
        index < bytes.length;
        index += chunkSize
    ) {

        const chunk = bytes.subarray(
            index,
            index + chunkSize
        );

        binary += String.fromCharCode(
            ...chunk
        );

    }

    return btoa(binary);

}


/* =====================================================
   15. ENCODE BINARY IMAGE AS BASE64
===================================================== */

async function encodeBinaryBase64(arrayBuffer) {

    const bytes = new Uint8Array(
        arrayBuffer
    );

    let binary = "";

    const chunkSize = 0x8000;

    for (
        let index = 0;
        index < bytes.length;
        index += chunkSize
    ) {

        const chunk = bytes.subarray(
            index,
            index + chunkSize
        );

        binary += String.fromCharCode(
            ...chunk
        );

    }

    return btoa(binary);

}


/* =====================================================
   16. LOAD LOCAL DEFAULT PROFILE IMAGE

   Called only if at least one image is missing.
===================================================== */

async function loadDefaultProfileImage() {

    if (cachedDefaultImageBase64) {

        return cachedDefaultImageBase64;

    }

    console.log(
        "[PROFILE SETUP] Loading local default image:",
        DEFAULT_PROFILE_IMAGE_URL.href
    );

    const response = await fetch(
        DEFAULT_PROFILE_IMAGE_URL,
        {
            cache: "no-store"
        }
    );

    if (!response.ok) {

        throw new Error(
            "Could not load local default profile image.\n\n" +
            "HTTP Status: " + response.status + "\n" +
            "Expected local path:\n" +
            DEFAULT_PROFILE_IMAGE_URL.href
        );

    }

    const imageBlob = await response.blob();

    if (!imageBlob.size) {

        throw new Error(
            "The local default profile image is empty."
        );

    }

    cachedDefaultImageBase64 =
        await encodeBinaryBase64(
            await imageBlob.arrayBuffer()
        );

    console.log(
        "[PROFILE SETUP] Local default image loaded successfully."
    );

    return cachedDefaultImageBase64;

}


/* =====================================================
   17. CREATE GITHUB FILE
===================================================== */

async function createGitHubFile(
    path,
    base64Content,
    commitMessage
) {

    const url = buildContentsURL(path).split("?")[0];

    const response = await authenticatedGitHubRequest(
        url,
        {

            method: "PUT",

            headers: {

                "Content-Type": "application/json"

            },

            body: JSON.stringify({

                message: commitMessage,

                content: base64Content,

                branch: BRANCH

            })

        }
    );

    return await response.json();

}


/* =====================================================
   18. CREATE MISSING PROFILE IMAGE
===================================================== */

async function createProfileImage(accountID) {

    const imagePath = [

        PROFILE_ROOT,

        accountID,

        PROFILE_IMAGE_FOLDER,

        PROFILE_IMAGE_NAME

    ].join("/");

    /*
        Recheck immediately before creating
        using the existing check function.
    */

    const imageExists = await checkFileExists(
        imagePath
    );

    if (imageExists) {

        console.log(
            "[PROFILE SETUP] Existing image preserved:",
            imagePath
        );

        return false;

    }

    const imageBase64 =
        await loadDefaultProfileImage();

    await createGitHubFile(

        imagePath,

        imageBase64,

        "Create default profile picture for " + accountID

    );

    console.log(
        "[PROFILE SETUP] Created profile image:",
        imagePath
    );

    report.imagesCreated++;

    return true;

}


/* =====================================================
   19. CREATE MISSING PROFILE SETUP JSON
===================================================== */

async function createProfileSetup(accountID) {

    const setupPath = [

        PROFILE_ROOT,

        accountID,

        PROFILE_SETUP_NAME

    ].join("/");

    /*
        Recheck before creating.
    */

    const setupExists = await checkFileExists(
        setupPath
    );

    if (setupExists) {

        console.log(
            "[PROFILE SETUP] Existing setup preserved:",
            setupPath
        );

        return false;

    }

    const setupData = {

        version: 1,

        accountId: accountID,

        profilePicture: {

            folder: PROFILE_IMAGE_FOLDER,

            file: PROFILE_IMAGE_NAME,

            path:
                PROFILE_IMAGE_FOLDER +
                "/" +
                PROFILE_IMAGE_NAME,

            isDefault: true

        },

        profileSetup: {

            initialized: true,

            createdAt: new Date().toISOString(),

            completed: true

        }

    };

    const jsonText = JSON.stringify(
        setupData,
        null,
        4
    );

    const base64Content = encodeTextBase64(
        jsonText
    );

    await createGitHubFile(

        setupPath,

        base64Content,

        "Create profile setup for " + accountID

    );

    console.log(
        "[PROFILE SETUP] Created setup JSON:",
        setupPath
    );

    report.setupFilesCreated++;

    return true;

}


/* =====================================================
   20. CHECK ONE ACCOUNT STRUCTURE

   This function does not retrieve a token.
   It only checks whether the required files exist.
===================================================== */

async function checkAccountProfile(accountID) {

    const profileFolder =
        PROFILE_ROOT + "/" + accountID;

    const imagePath = [

        profileFolder,

        PROFILE_IMAGE_FOLDER,

        PROFILE_IMAGE_NAME

    ].join("/");

    const setupPath =
        profileFolder + "/" + PROFILE_SETUP_NAME;

    const imageExists = await checkFileExists(
        imagePath
    );

    const setupExists = await checkFileExists(
        setupPath
    );

    const result = {

        accountID,

        imagePath,

        setupPath,

        imageExists,

        setupExists,

        needsImage: !imageExists,

        needsSetup: !setupExists,

        complete: imageExists && setupExists

    };

    console.log(
        "[PROFILE SETUP] Profile check:",
        result
    );

    return result;

}


/* =====================================================
   21. CHECK ALL PROFILE STRUCTURES

   No token.
   No uploads.
   No image loading.
===================================================== */

async function checkAllProfiles(accountIDs) {

    const results = [];

    showStatus(
        "Checking existing profile folders and files.\n\n" +
        "No GitHub token will be retrieved unless something is missing."
    );

    for (
        let index = 0;
        index < accountIDs.length;
        index++
    ) {

        const accountID = accountIDs[index];

        showStatus(
            "Checking profile " +
            (index + 1) +
            " of " +
            accountIDs.length +
            "\n\nAccount ID:\n" +
            accountID
        );

        const result = await checkAccountProfile(
            accountID
        );

        results.push(result);

        if (result.complete) {

            report.accountsAlreadyComplete++;

        }

    }

    return results;

}


/* =====================================================
   22. PROCESS MISSING FILES

   Token is retrieved before this function is called.
===================================================== */

async function processMissingProfiles(results) {

    for (
        let index = 0;
        index < results.length;
        index++
    ) {

        const result = results[index];

        if (result.complete) {

            continue;

        }

        const accountID = result.accountID;

        showStatus(
            "Creating missing profile files.\n\n" +
            "Account " +
            (index + 1) +
            " of " +
            results.length +
            "\n\nAccount ID:\n" +
            accountID
        );

        try {

            report.profilesCreated++;

            if (result.needsImage) {

                await createProfileImage(
                    accountID
                );

            }

            if (result.needsSetup) {

                await createProfileSetup(
                    accountID
                );

            }

        } catch (error) {

            report.accountsFailed++;

            console.error(
                "[PROFILE SETUP] Account failed:",
                accountID,
                error
            );

        }

    }

}


/* =====================================================
   23. FINAL REPORT
===================================================== */

function showFinalReport() {

    const message =

        "PROFILE FOLDER CHECK FINISHED\n\n" +

        "Accounts found: " +
        report.accountsFound +

        "\nProfiles requiring work: " +
        report.profilesCreated +

        "\nProfile pictures created: " +
        report.imagesCreated +

        "\nSetup JSON files created: " +
        report.setupFilesCreated +

        "\nAccounts already complete: " +
        report.accountsAlreadyComplete +

        "\nAccounts failed: " +
        report.accountsFailed;

    showStatus(message);

}


/* =====================================================
   24. MAIN PROCESS
===================================================== */

async function runProfileFolderCreator() {

    console.log(
        "====================================="
    );

    console.log(
        "[PROFILE SETUP] Starting profile folder check."
    );

    console.log(
        "====================================="
    );

    try {

        /* =============================================
           STEP 1: READ ACCOUNTS WITHOUT TOKEN
        ============================================= */

        const accounts = await readAccounts();

        const accountIDs = extractAccountIDs(
            accounts
        );

        report.accountsFound = accountIDs.length;

        if (accountIDs.length === 0) {

            showStatus(
                "No valid account IDs were found.\n\n" +
                "No token was retrieved.\n" +
                "No files were created."
            );

            return;

        }


        /* =============================================
           STEP 2: CHECK ALL PROFILE STRUCTURES
        ============================================= */

        const profileResults = await checkAllProfiles(
            accountIDs
        );


        /* =============================================
           STEP 3: CHECK WHETHER WORK IS REQUIRED
        ============================================= */

        const missingProfiles = profileResults.filter(
            result => !result.complete
        );

        if (missingProfiles.length === 0) {

            showStatus(
                "ALL PROFILES ARE COMPLETE.\n\n" +

                "Accounts checked: " +
                report.accountsFound +

                "\nComplete profiles: " +
                report.accountsAlreadyComplete +

                "\n\nNo changes are needed.\n" +
                "No GitHub token was retrieved.\n" +
                "No default image was loaded.\n" +
                "No files were created or updated."
            );

            console.log(
                "[PROFILE SETUP] Everything is already complete. Nothing to do."
            );

            return;

        }


        /* =============================================
           STEP 4: RETRIEVE TOKEN ONLY WHEN NEEDED
        ============================================= */

        await retrieveGitHubToken();


        /* =============================================
           STEP 5: CREATE ONLY MISSING FILES
        ============================================= */

        await processMissingProfiles(
            profileResults
        );


        /* =============================================
           STEP 6: FINAL REPORT
        ============================================= */

        showFinalReport();

        console.log(
            "[PROFILE SETUP] Final report:",
            report
        );

    } catch (error) {

        console.error(
            "[PROFILE SETUP] PROCESS FAILED:",
            error
        );

        showError(
            error.message
        );

    }

}


/* =====================================================
   25. START PROCESS
===================================================== */

export const profileFolderCreation =
    runProfileFolderCreator();
