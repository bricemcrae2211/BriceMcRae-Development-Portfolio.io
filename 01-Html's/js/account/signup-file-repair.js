
"use strict";

/* =====================================================
   01. IMPORTS
===================================================== */

import {
    ACCOUNT_PATH,
    BRANCH,
    GITHUB_API_BASE,
    GITHUB_API_VERSION,
    GITHUB_ACCEPT_HEADER
} from "./signup-config.js";

import {
    requestGitHubToken
} from "./signup-token-retriever.js";

import {
    validateFileConfiguration,
    validateAccountObject,
    validateAccountCollection
} from "./signup-file-validator.js";


/* =====================================================
   02. REPAIR CONFIGURATION
===================================================== */

const REPAIR_CONFIG = Object.freeze({

    debug: true,

    createMissingFiles: true,

    repairEmptyFiles: true,

    repairInvalidJSON: true,

    repairMissingFields: true,

    removeUnexpectedFields: true,

    normalizeLegacyAccounts: true,

    preservePasswords: true,

    preserveAdminStatus: true,

    preserveCorruptedOriginal: true,

    verifyAfterRepair: true

});


/* =====================================================
   03. DEBUG
===================================================== */

function log(message, details = null) {

    if (!REPAIR_CONFIG.debug) {
        return;
    }

    if (details !== null) {

        console.log(
            `[SIGNUP FILE REPAIR] ${message}`,
            details
        );

    } else {

        console.log(
            `[SIGNUP FILE REPAIR] ${message}`
        );

    }

}


/* =====================================================
   04. GITHUB TOKEN
===================================================== */

async function getHeaders() {

    const token = await requestGitHubToken();

    if (
        typeof token !== "string" ||
        !token.trim()
    ) {

        throw new Error(
            "GitHub access token is missing."
        );

    }

    return {

        Accept: GITHUB_ACCEPT_HEADER,

        Authorization: `Bearer ${token}`,

        "X-GitHub-Api-Version": GITHUB_API_VERSION,

        "Content-Type": "application/json"

    };

}


/* =====================================================
   05. GITHUB URL
===================================================== */

function getURL(path, includeBranch = true) {

    const base = GITHUB_API_BASE.replace(/\/+$/, "");

    const encodedPath = path
        .split("/")
        .map(encodeURIComponent)
        .join("/");

    const url = `${base}/${encodedPath}`;

    return includeBranch
        ? `${url}?ref=${encodeURIComponent(BRANCH)}`
        : url;

}


/* =====================================================
   06. BASE64
===================================================== */

function encodeBase64(bytes) {

    let binary = "";

    const CHUNK_SIZE = 8192;

    for (
        let index = 0;
        index < bytes.length;
        index += CHUNK_SIZE
    ) {

        const chunk = bytes.subarray(
            index,
            Math.min(
                index + CHUNK_SIZE,
                bytes.length
            )
        );

        binary += String.fromCharCode(...chunk);

    }

    return btoa(binary);

}


function decodeBase64(value) {

    const binary = atob(
        value.replace(/\s/g, "")
    );

    const bytes = new Uint8Array(
        binary.length
    );

    for (let index = 0; index < binary.length; index++) {

        bytes[index] = binary.charCodeAt(index);

    }

    return bytes;

}


/* =====================================================
   07. JSON ENCODING
===================================================== */

function encodeJSON(data) {

    const bytes = new TextEncoder().encode(
        JSON.stringify(data, null, 4)
    );

    return encodeBase64(bytes);

}


function decodeJSON(content) {

    const bytes = decodeBase64(content);

    return JSON.parse(
        new TextDecoder().decode(bytes)
    );

}


/* =====================================================
   08. READ ACCOUNT FILE
===================================================== */

async function readGitHubFile(path, headers) {

    const response = await fetch(
        getURL(path),
        {
            method: "GET",
            headers,
            cache: "no-store"
        }
    );

    if (response.status === 404) {

        return {

            path,

            exists: false,

            sha: null,

            content: "",

            data: null,

            empty: true,

            validJSON: false,

            needsRepair: true,

            problems: [
                "File does not exist."
            ]

        };

    }

    if (!response.ok) {

        throw new Error(
            `Could not read ${path}: HTTP ${response.status}.`
        );

    }

    const file = await response.json();

    if (
        file.type !== "file" ||
        !file.sha
    ) {

        throw new Error(
            `Invalid GitHub file response for ${path}.`
        );

    }

    if (typeof file.content !== "string") {

        throw new Error(
            `GitHub returned unreadable content for ${path}.`
        );

    }

    const empty =
        file.size === 0 ||
        file.content.trim().length === 0;

    if (empty) {

        return {

            path,

            exists: true,

            sha: file.sha,

            content: file.content,

            data: null,

            empty: true,

            validJSON: false,

            needsRepair: true,

            problems: [
                "JSON file is empty."
            ]

        };

    }

    let data;

    try {

        data = decodeJSON(file.content);

    } catch {

        return {

            path,

            exists: true,

            sha: file.sha,

            content: file.content,

            data: null,

            empty: false,

            validJSON: false,

            needsRepair: true,

            problems: [
                "JSON syntax is invalid."
            ]

        };

    }

    return {

        path,

        exists: true,

        sha: file.sha,

        content: file.content,

        data,

        empty: false,

        validJSON: true,

        needsRepair: false,

        problems: []

    };

}


/* =====================================================
   09. EXTRACT RAW ACCOUNTS
===================================================== */

function extractRawAccounts(data) {

    if (Array.isArray(data)) {
        return data;
    }

    if (
        !data ||
        typeof data !== "object"
    ) {

        return [];

    }

    if (Array.isArray(data.accounts)) {

        return data.accounts;

    }

    if (
        typeof data.accountId === "string" ||
        typeof data.username === "string"
    ) {

        return [data];

    }

    return [];

}


/* =====================================================
   10. RECOVER OBJECTS FROM DAMAGED JSON
===================================================== */

function recoverJSONObjects(content) {

    const recovered = [];

    const stack = [];

    let insideString = false;

    let escaped = false;

    for (
        let index = 0;
        index < content.length;
        index++
    ) {

        const character = content[index];

        if (insideString) {

            if (escaped) {

                escaped = false;

                continue;

            }

            if (character === "\\") {

                escaped = true;

                continue;

            }

            if (character === '"') {

                insideString = false;

            }

            continue;

        }

        if (character === '"') {

            insideString = true;

            continue;

        }

        if (character === "{") {

            stack.push(index);

            continue;

        }

        if (character === "}") {

            if (stack.length === 0) {
                continue;
            }

            const start = stack.pop();

            const fragment = content.slice(
                start,
                index + 1
            );

            try {

                const parsed = JSON.parse(fragment);

                if (
                    parsed &&
                    typeof parsed === "object" &&
                    !Array.isArray(parsed)
                ) {

                    recovered.push(parsed);

                }

            } catch {

                // Ignore unrecoverable fragments.

            }

        }

    }

    const accounts = recovered.filter(record =>

        typeof record.accountId === "string" &&
        typeof record.username === "string" &&
        typeof record.email === "string" &&
        typeof record.password === "string"

    );

    const unique = [];

    const seen = new Set();

    for (const account of accounts) {

        const key = JSON.stringify(account);

        if (!seen.has(key)) {

            seen.add(key);

            unique.push(account);

        }

    }

    return unique;

}


/* =====================================================
   11. REPAIR ACCOUNT OBJECT
===================================================== */

function repairAccountObject(original, path, index) {

    if (
        !original ||
        typeof original !== "object" ||
        Array.isArray(original)
    ) {

        throw new Error(
            `${path}: Account ${index + 1} is not an object.`
        );

    }

    if (
        typeof original.password !== "string" ||
        !original.password.length
    ) {

        throw new Error(
            `${path}: Account ${index + 1} has no recoverable password.`
        );

    }

    for (const field of [
        "accountId",
        "username",
        "email"
    ]) {

        if (
            typeof original[field] !== "string" ||
            !original[field].trim()
        ) {

            throw new Error(
                `${path}: Account ${index + 1} has missing or invalid ${field}.`
            );

        }

    }

    let isAdmin;

    if (typeof original.isAdmin === "boolean") {

        isAdmin = original.isAdmin;

    } else if (
        typeof original.isAdmin === "undefined" &&
        REPAIR_CONFIG.normalizeLegacyAccounts
    ) {

        isAdmin = false;

    } else {

        throw new Error(
            `${path}: Account ${index + 1} has an invalid isAdmin value.`
        );

    }

    const record = {

        accountId: original.accountId.trim(),

        username: original.username.trim(),

        email: original.email.trim(),

        password: original.password,

        isAdmin

    };

    const validation = validateAccountObject(record);

    if (!validation.valid) {

        throw new Error(
            `${path}: Account ${index + 1}: ` +
            validation.problems.join(" ")
        );

    }

    return {

        record,

        repaired:
            JSON.stringify(original) !== JSON.stringify(record)

    };

}


/* =====================================================
   12. REPAIR ACCOUNT COLLECTION
===================================================== */

function repairAccountCollection(file) {

    const rawAccounts = extractRawAccounts(
        file.data
    );

    const accounts = [];

    let needsRepair =
        !file.validJSON ||
        file.empty ||
        !file.exists;

    for (
        let index = 0;
        index < rawAccounts.length;
        index++
    ) {

        const result = repairAccountObject(
            rawAccounts[index],
            file.path,
            index
        );

        accounts.push(result.record);

        if (result.repaired) {

            needsRepair = true;

        }

    }

    const validation = validateAccountCollection({
        accounts
    });

    if (!validation.valid) {

        throw new Error(
            `${file.path}: ` +
            validation.problems.join(" ")
        );

    }

    if (
        !file.data ||
        typeof file.data !== "object" ||
        Array.isArray(file.data) ||
        !Array.isArray(file.data.accounts)
    ) {

        needsRepair = true;

    }

    if (
        file.data &&
        typeof file.data === "object" &&
        !Array.isArray(file.data)
    ) {

        const rootFields = Object.keys(file.data);

        if (
            rootFields.length !== 1 ||
            rootFields[0] !== "accounts"
        ) {

            needsRepair = true;

        }

    }

    return {

        accounts,

        needsRepair,

        accountCount: accounts.length

    };

}


/* =====================================================
   13. VALIDATE UNIQUE ACCOUNTS
===================================================== */

function validateUniqueAccounts(accounts, path) {

    const ids = new Set();

    const usernames = new Set();

    const emails = new Set();

    for (let index = 0; index < accounts.length; index++) {

        const account = accounts[index];

        const id = account.accountId;

        const username = account.username.toLowerCase();

        const email = account.email.toLowerCase();

        if (ids.has(id)) {

            throw new Error(
                `${path}: Duplicate account ID: ${id}`
            );

        }

        if (usernames.has(username)) {

            throw new Error(
                `${path}: Duplicate username: ${account.username}`
            );

        }

        if (emails.has(email)) {

            throw new Error(
                `${path}: Duplicate email: ${account.email}`
            );

        }

        ids.add(id);

        usernames.add(username);

        emails.add(email);

    }

}


/* =====================================================
   14. BACKUP ORIGINAL DAMAGED FILE
===================================================== */

async function backupOriginalFile(file, headers) {

    if (
        !REPAIR_CONFIG.preserveCorruptedOriginal ||
        !file.exists ||
        !file.content
    ) {

        return null;

    }

    const originalBytes = decodeBase64(
        file.content
    );

    const originalText = new TextDecoder().decode(
        originalBytes
    );

    const backupPath =
        `${file.path}.repair-backup-${Date.now()}.txt`;

    const body = {

        message: `Backup original contents before repairing ${file.path}`,

        branch: BRANCH,

        content: encodeBase64(
            new TextEncoder().encode(originalText)
        )

    };

    const response = await fetch(
        getURL(backupPath, false),
        {
            method: "PUT",
            headers,
            body: JSON.stringify(body)
        }
    );

    if (!response.ok) {

        throw new Error(
            `Could not preserve original ${file.path}: ` +
            `HTTP ${response.status}. ` +
            await response.text()
        );

    }

    const result = await response.json();

    if (
        !result.content ||
        result.content.path !== backupPath
    ) {

        throw new Error(
            `GitHub did not confirm backup: ${backupPath}`
        );

    }

    log(
        `Original file preserved: ${backupPath}`
    );

    return backupPath;

}


/* =====================================================
   15. WRITE REPAIRED ACCOUNT FILE
===================================================== */

async function writeRepairedFile(
    path,
    accounts,
    sha,
    headers
) {

    const collection = {
        accounts
    };

    const validation = validateAccountCollection(
        collection
    );

    if (!validation.valid) {

        throw new Error(
            `${path} cannot be saved: ` +
            validation.problems.join(" ")
        );

    }

    validateUniqueAccounts(
        accounts,
        path
    );

    const body = {

        message: `Repair account JSON: ${path}`,

        branch: BRANCH,

        content: encodeJSON(collection)

    };

    if (sha) {

        body.sha = sha;

    }

    const response = await fetch(
        getURL(path, false),
        {
            method: "PUT",
            headers,
            body: JSON.stringify(body)
        }
    );

    if (!response.ok) {

        throw new Error(
            `Could not repair ${path}: HTTP ${response.status}. ` +
            await response.text()
        );

    }

    const result = await response.json();

    if (
        !result.content ||
        result.content.path !== path ||
        !result.content.sha
    ) {

        throw new Error(
            `GitHub did not confirm repaired file: ${path}`
        );

    }

    return result;

}


/* =====================================================
   16. VERIFY SAVED ACCOUNT FILE
===================================================== */

async function verifySavedFile(
    path,
    expectedAccounts,
    headers
) {

    const verification = await readGitHubFile(
        path,
        headers
    );

    if (
        !verification.exists ||
        !verification.validJSON ||
        verification.empty
    ) {

        throw new Error(
            `${path} was not saved as valid JSON.`
        );

    }

    const verifiedAccounts = extractRawAccounts(
        verification.data
    );

    const validation = validateAccountCollection({
        accounts: verifiedAccounts
    });

    if (!validation.valid) {

        throw new Error(
            `${path} failed read-back validation: ` +
            validation.problems.join(" ")
        );

    }

    validateUniqueAccounts(
        verifiedAccounts,
        path
    );

    if (
        JSON.stringify(verifiedAccounts) !==
        JSON.stringify(expectedAccounts)
    ) {

        throw new Error(
            `${path} read-back data does not match the saved collection.`
        );

    }

    return {

        validJSON: true,

        accountCount: verifiedAccounts.length,

        sha: verification.sha,

        data: verifiedAccounts

    };

}


/* =====================================================
   17. REPAIR ACCOUNT FILE
===================================================== */

async function repairOneFile(item, headers) {

    const file = await readGitHubFile(
        item.path,
        headers
    );

    log(
        `Checking ${item.label}.`,
        {
            exists: file.exists,
            empty: file.empty,
            validJSON: file.validJSON
        }
    );

    let accounts = [];

    let needsWriting = false;

    let backupPath = null;

    if (
        file.exists &&
        file.validJSON &&
        !file.empty
    ) {

        const repaired = repairAccountCollection(file);

        accounts = repaired.accounts;

        needsWriting = repaired.needsRepair;

        log(
            `${item.label} JSON was parsed.`,
            {
                accountCount: accounts.length,
                needsRepair: needsWriting
            }
        );

    } else {

        needsWriting = true;

        if (!file.exists) {

            log(
                `${item.label} is missing. Creating an empty collection.`
            );

        } else if (file.empty) {

            log(
                `${item.label} is empty. Creating an empty collection.`
            );

        } else {

            log(
                `${item.label} contains malformed JSON. Recovering account records.`
            );

            if (REPAIR_CONFIG.repairInvalidJSON) {

                accounts = recoverJSONObjects(
                    file.content
                );

            }

        }

        if (
            file.exists &&
            file.content
        ) {

            backupPath = await backupOriginalFile(
                file,
                headers
            );

        }

        const repairedAccounts = [];

        for (
            let index = 0;
            index < accounts.length;
            index++
        ) {

            try {

                const result = repairAccountObject(
                    accounts[index],
                    item.path,
                    index
                );

                repairedAccounts.push(
                    result.record
                );

            } catch (error) {

                log(
                    `Account record ${index + 1} could not be recovered.`,
                    error.message
                );

            }

        }

        accounts = repairedAccounts;

    }

    const validation = validateAccountCollection({
        accounts
    });

    if (!validation.valid) {

        throw new Error(
            `${item.label} cannot be repaired: ` +
            validation.problems.join(" ")
        );

    }

    validateUniqueAccounts(
        accounts,
        item.path
    );

    if (needsWriting) {

        await writeRepairedFile(
            item.path,
            accounts,
            file.sha,
            headers
        );

    }

    const verification = await verifySavedFile(
        item.path,
        accounts,
        headers
    );

    log(
        `${item.label} passed read-back verification.`,
        {
            accountCount: verification.accountCount,
            repaired: needsWriting
        }
    );

    return {

        path: item.path,

        validJSON: true,

        repaired: needsWriting,

        accountCount: verification.accountCount,

        sha: verification.sha,

        backupPath

    };

}


/* =====================================================
   18. REPAIR ACCOUNT FILES

   Only ACCOUNT_PATH is accessed.
===================================================== */

export async function repairAccountFiles() {

    validateFileConfiguration();

    const headers = await getHeaders();

    log(
        "Starting account JSON validation and repair."
    );

    const result = await repairOneFile(
        {
            path: ACCOUNT_PATH,
            label: "Account JSON"
        },
        headers
    );

    if (REPAIR_CONFIG.verifyAfterRepair) {

        const verification = await readGitHubFile(
            ACCOUNT_PATH,
            headers
        );

        if (
            !verification.exists ||
            !verification.validJSON ||
            verification.empty
        ) {

            throw new Error(
                "Final verification failed: account JSON is not valid."
            );

        }

        const accounts = extractRawAccounts(
            verification.data
        );

        const validation = validateAccountCollection({
            accounts
        });

        if (!validation.valid) {

            throw new Error(
                "Final account verification failed: " +
                validation.problems.join(" ")
            );

        }

        validateUniqueAccounts(
            accounts,
            ACCOUNT_PATH
        );

        log(
            "Final account JSON verification successful."
        );

        return {

            success: true,

            validJSON: true,

            accountCount: accounts.length,

            files: [result],

            message:
                "Account JSON was successfully validated, repaired, and verified."

        };

    }

    return {

        success: true,

        validJSON: true,

        files: [result],

        message:
            "Account JSON repair completed."

    };

}


/* =====================================================
   19. EXPORT REPAIR CONFIGURATION
===================================================== */

export {
    REPAIR_CONFIG
};
