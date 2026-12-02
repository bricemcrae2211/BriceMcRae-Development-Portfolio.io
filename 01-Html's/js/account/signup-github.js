
"use strict";

/* =====================================================
   01. IMPORTS
===================================================== */

import {
    OWNER,
    REPOSITORY,
    BRANCH,
    ACCOUNT_PATH,
    GITHUB_API_BASE,
    GITHUB_API_VERSION,
    GITHUB_ACCEPT_HEADER
} from "./signup-config.js";

import {
    requestGitHubToken
} from "./signup-token-retriever.js";

import {
    ACCOUNT_FIELDS,
    validateFileConfiguration,
    validateAccountObject,
    validateAccountCollection
} from "./signup-file-validator.js";

import {
    repairAccountFiles
} from "./signup-file-repair.js";

import {
    encryptPassword,
    decryptPassword,
    isEncryptedPassword
} from "./password-vault.js";


/* =====================================================
   02. REGISTRATION TYPES
===================================================== */

const REGISTRATION_TYPES = Object.freeze({
    NORMAL: "normal",
    ADMIN: "admin"
});


/* =====================================================
   03. GITHUB TOKEN
===================================================== */

async function getGitHubToken() {

    const token = await requestGitHubToken();

    if (
        typeof token !== "string" ||
        !token.trim()
    ) {
        throw new Error(
            "GitHub access token is missing."
        );
    }

    return token;

}


/* =====================================================
   04. REPAIR ACCOUNT FILE
===================================================== */

async function runAccountFileRepair() {

    validateFileConfiguration();

    const result = await repairAccountFiles();

    if (
        !result ||
        result.success !== true
    ) {
        throw new Error(
            "ACCOUNT FILE REPAIR FAILED: " +
            (
                result?.message ||
                "Account file repair was not confirmed."
            )
        );
    }

    return result;

}


/* =====================================================
   05. GITHUB HEADERS
===================================================== */

function getHeaders(token) {

    return {
        Accept: GITHUB_ACCEPT_HEADER,
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": GITHUB_API_VERSION,
        "Content-Type": "application/json"
    };

}


/* =====================================================
   06. GITHUB URL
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
   07. BASE64 HELPERS
===================================================== */

function encodeBase64(bytes) {

    let binary = "";

    for (const byte of bytes) {
        binary += String.fromCharCode(byte);
    }

    return btoa(binary);

}


function decodeBase64(value) {

    const binary = atob(
        value.replace(/\s/g, "")
    );

    return Uint8Array.from(
        binary,
        character => character.charCodeAt(0)
    );

}


/* =====================================================
   08. JSON HELPERS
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
   09. GENERATE ACCOUNT ID
===================================================== */

function generateAccountId() {

    if (
        globalThis.crypto &&
        typeof globalThis.crypto.randomUUID === "function"
    ) {
        return globalThis.crypto.randomUUID();
    }

    return (
        "account_" +
        Date.now() +
        "_" +
        Math.random().toString(36).slice(2, 12)
    );

}


/* =====================================================
   10. REGISTRATION TYPE
===================================================== */

function getRegistrationAdminStatus(registrationType) {

    if (
        registrationType !== REGISTRATION_TYPES.NORMAL &&
        registrationType !== REGISTRATION_TYPES.ADMIN
    ) {
        throw new Error(
            "Invalid registration type. Use normal or admin."
        );
    }

    return registrationType === REGISTRATION_TYPES.ADMIN;

}


/* =====================================================
   11. VALIDATE ACCOUNT FIELDS
===================================================== */

function validateAccountFields(record) {

    if (
        !record ||
        typeof record !== "object" ||
        Array.isArray(record)
    ) {
        throw new Error(
            "Account information is invalid."
        );
    }

    const actualFields = Object.keys(record);

    if (
        JSON.stringify(actualFields) !==
        JSON.stringify(ACCOUNT_FIELDS)
    ) {
        throw new Error(
            "Account record has an incorrect field structure."
        );
    }

    if (
        typeof record.accountId !== "string" ||
        !record.accountId.trim()
    ) {
        throw new Error("Account ID is missing.");
    }

    if (
        typeof record.username !== "string" ||
        !record.username.trim()
    ) {
        throw new Error("Username is missing.");
    }

    if (
        typeof record.email !== "string" ||
        !record.email.trim()
    ) {
        throw new Error("Email is missing.");
    }

    if (
        typeof record.password !== "string" ||
        !record.password.length
    ) {
        throw new Error("Password field is missing.");
    }

    if (typeof record.isAdmin !== "boolean") {
        throw new Error(
            "isAdmin must be either true or false."
        );
    }

}


/* =====================================================
   12. VALIDATE ENCRYPTED PASSWORD
===================================================== */

function validateEncryptedAccountPassword(record) {

    if (!isEncryptedPassword(record.password)) {

        throw new Error(
            `Account ${record.username} does not contain ` +
            "a valid AES-GCM encrypted password."
        );

    }

    return true;

}


/* =====================================================
   13. CREATE ACCOUNT RECORD
===================================================== */

function createAccountRecord(
    account,
    registrationType
) {

    if (
        !account ||
        typeof account !== "object" ||
        Array.isArray(account)
    ) {
        throw new Error(
            "Account information is invalid."
        );
    }

    const isAdmin = getRegistrationAdminStatus(
        registrationType
    );

    const record = {

        accountId:
            typeof account.accountId === "string" &&
            account.accountId.trim()
                ? account.accountId.trim()
                : generateAccountId(),

        username: String(
            account.username || ""
        ).trim(),

        email: String(
            account.email || ""
        ).trim(),

        password: String(
            account.password || ""
        ),

        isAdmin

    };

    const validation = validateAccountObject(record);

    if (!validation.valid) {

        throw new Error(
            "Account validation failed: " +
            validation.problems.join(" ")
        );

    }

    validateAccountFields(record);

    return record;

}


/* =====================================================
   14. DECRYPT ACCOUNT PASSWORD
===================================================== */

export async function decryptAccountPassword(
    encryptedPassword,
    githubToken = null
) {

    const token =
        githubToken || await getGitHubToken();

    if (!isEncryptedPassword(encryptedPassword)) {

        throw new Error(
            "Password is not in the supported AES-GCM format."
        );

    }

    return await decryptPassword(
        encryptedPassword,
        token
    );

}


/* =====================================================
   15. VERIFY ACCOUNT PASSWORD

   Uses AES-GCM decryption.

   This replaces PBKDF2 verification.
===================================================== */

export async function verifyAccountPassword(
    enteredPassword,
    storedEncryptedPassword,
    githubToken = null
) {

    if (
        typeof enteredPassword !== "string" ||
        typeof storedEncryptedPassword !== "string"
    ) {
        return false;
    }

    if (!isEncryptedPassword(storedEncryptedPassword)) {
        return false;
    }

    try {

        const decryptedPassword =
            await decryptAccountPassword(
                storedEncryptedPassword,
                githubToken
            );

        return decryptedPassword === enteredPassword;

    } catch {

        return false;

    }

}


/* =====================================================
   16. LOAD GITHUB ACCOUNT JSON
===================================================== */

async function loadGitHubJSON(path, headers) {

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
            exists: false,
            sha: null,
            path,
            accounts: []
        };

    }

    if (!response.ok) {

        throw new Error(
            `Could not load ${path}: HTTP ${response.status}.`
        );

    }

    const file = await response.json();

    if (
        file.type !== "file" ||
        !file.sha ||
        typeof file.content !== "string"
    ) {
        throw new Error(
            `Invalid GitHub file response: ${path}`
        );
    }

    let data;

    try {

        data = decodeJSON(file.content);

    } catch {

        throw new Error(
            `Cannot read JSON in ${path}. ` +
            "Existing account data was not overwritten."
        );

    }

    const accounts = Array.isArray(data?.accounts)
        ? data.accounts
        : [data];

    for (const account of accounts) {
        validateAccountFields(account);
    }

    return {

        exists: true,
        sha: file.sha,
        path,

        accounts: accounts.map(
            account => ({ ...account })
        )

    };

}


/* =====================================================
   17. VALIDATE COLLECTION
===================================================== */

function validateCollection(accounts, label) {

    const validation = validateAccountCollection({
        accounts
    });

    if (!validation.valid) {

        throw new Error(
            `${label} validation failed: ` +
            validation.problems.join(" ")
        );

    }

    for (const account of accounts) {
        validateAccountFields(account);
    }

    return true;

}


/* =====================================================
   18. CHECK DUPLICATES
===================================================== */

function checkForDuplicate(accounts, newAccount) {

    const username = newAccount.username.toLowerCase();

    const email = newAccount.email.toLowerCase();

    for (const existing of accounts) {

        if (
            existing.username.toLowerCase() === username
        ) {
            throw new Error(
                "An account with this username already exists."
            );
        }

        if (
            existing.email.toLowerCase() === email
        ) {
            throw new Error(
                "An account with this email already exists."
            );
        }

    }

}


/* =====================================================
   19. SAVE GITHUB ACCOUNT JSON
===================================================== */

async function saveGitHubJSON(
    path,
    accounts,
    sha,
    message,
    headers
) {

    validateCollection(accounts, path);

    const body = {

        message,

        branch: BRANCH,

        content: encodeJSON({
            accounts
        })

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
            `Could not save ${path}: HTTP ${response.status}. ` +
            await response.text()
        );

    }

    const result = await response.json();

    if (
        !result.content ||
        result.content.path !== path
    ) {
        throw new Error(
            `GitHub did not confirm saved file: ${path}`
        );
    }

    return result;

}


/* =====================================================
   20. NORMALIZE EXISTING ACCOUNTS

   AES-GCM passwords are preserved.

   Legacy PBKDF2 hashes cannot be decrypted.
   They are preserved and require password reset.
===================================================== */

async function normalizeAccountRecords(accounts) {

    const normalized = [];

    for (const original of accounts) {

        validateAccountFields(original);

        const record = { ...original };

        if (isEncryptedPassword(record.password)) {

            normalized.push(record);

            continue;

        }

        if (
            typeof record.password === "string" &&
            record.password.startsWith("pbkdf2$")
        ) {

            normalized.push(record);

            continue;

        }

        throw new Error(
            `Cannot safely save account ${record.username}: ` +
            "unsupported password format."
        );

    }

    return normalized;

}


/* =====================================================
   21. LOAD ACCOUNT FILE
===================================================== */

export async function loadAccountFiles() {

    const repair = await runAccountFileRepair();

    const token = await getGitHubToken();

    const headers = getHeaders(token);

    const accountFile = await loadGitHubJSON(
        ACCOUNT_PATH,
        headers
    );

    return {

        accountFile,

        accountData: {
            accounts: accountFile.accounts
        },

        passwordStatuses: accountFile.accounts.map(
            account => ({

                accountId: account.accountId,

                username: account.username,

                encrypted: isEncryptedPassword(
                    account.password
                ),

                legacyHash:
                    account.password.startsWith("pbkdf2$")

            })
        ),

        repair

    };

}


/* =====================================================
   22. GET INDIVIDUAL ACCOUNT PASSWORD
===================================================== */

export async function getAccountPassword(accountId) {

    if (
        typeof accountId !== "string" ||
        !accountId.trim()
    ) {
        throw new Error(
            "A valid account ID is required."
        );
    }

    const token = await getGitHubToken();

    const headers = getHeaders(token);

    const accountFile = await loadGitHubJSON(
        ACCOUNT_PATH,
        headers
    );

    if (!accountFile.exists) {
        throw new Error(
            "Account JSON file does not exist."
        );
    }

    const account = accountFile.accounts.find(
        item => item.accountId === accountId
    );

    if (!account) {
        throw new Error(
            "Account was not found."
        );
    }

    return {

        accountId: account.accountId,

        username: account.username,

        password: await decryptAccountPassword(
            account.password,
            token
        )

    };

}


/* =====================================================
   23. SAVE ACCOUNT FILE

   AES-256-GCM ENCRYPTION

   NORMAL = isAdmin false
   ADMIN  = isAdmin true
===================================================== */

export async function saveAccountFiles(
    account,
    registrationType = REGISTRATION_TYPES.NORMAL
) {

    const repair = await runAccountFileRepair();

    const isAdmin = getRegistrationAdminStatus(
        registrationType
    );

    const githubToken = await getGitHubToken();

    const headers = getHeaders(githubToken);

    const newAccount = createAccountRecord(
        account,
        registrationType
    );

    const accountFile = await loadGitHubJSON(
        ACCOUNT_PATH,
        headers
    );

    const accountRecords =
        await normalizeAccountRecords(
            accountFile.accounts
        );

    checkForDuplicate(
        accountRecords,
        newAccount
    );


    /* =============================================
       ENCRYPT NEW PASSWORD
    ============================================= */

    const encryptedPassword = await encryptPassword(
        newAccount.password,
        githubToken
    );

    if (!isEncryptedPassword(encryptedPassword)) {
        throw new Error(
            "Password encryption failed."
        );
    }


    /* =============================================
       CREATE ACCOUNT RECORD
    ============================================= */

    const accountRecord = {

        accountId: newAccount.accountId,

        username: newAccount.username,

        email: newAccount.email,

        password: encryptedPassword,

        isAdmin

    };

    validateEncryptedAccountPassword(
        accountRecord
    );

    accountRecords.push(accountRecord);

    validateCollection(
        accountRecords,
        "Account JSON"
    );


    /* =============================================
       SAVE ACCOUNT JSON
    ============================================= */

    await saveGitHubJSON(
        ACCOUNT_PATH,
        accountRecords,
        accountFile.sha,
        `Add ${registrationType} account: ${newAccount.username}`,
        headers
    );


    /* =============================================
       VERIFY SAVED ACCOUNT
    ============================================= */

    const verification = await verifyAccountFiles(
        newAccount.accountId
    );

    if (!verification.success) {
        throw new Error(
            "Account verification failed: " +
            verification.message
        );
    }

    if (verification.isAdmin !== isAdmin) {
        throw new Error(
            "Saved account admin status does not match registration type."
        );
    }

    return {

        success: true,

        registrationType,

        accountId: newAccount.accountId,

        username: newAccount.username,

        email: newAccount.email,

        isAdmin,

        totalAccounts: accountRecords.length,

        fields: [...ACCOUNT_FIELDS],

        accountPath: ACCOUNT_PATH,

        repair,

        passwordStorage: "AES-256-GCM",

        encryptionFormat: "v1$salt$iv$ciphertext",

        verification

    };

}


/* =====================================================
   24. VERIFY ACCOUNT FILE
===================================================== */

export async function verifyAccountFiles(accountId) {

    await runAccountFileRepair();

    const githubToken = await getGitHubToken();

    const headers = getHeaders(githubToken);

    const accountFile = await loadGitHubJSON(
        ACCOUNT_PATH,
        headers
    );

    if (!accountFile.exists) {
        return {
            success: false,
            message: "Account JSON file does not exist."
        };
    }

    try {

        validateCollection(
            accountFile.accounts,
            ACCOUNT_PATH
        );

    } catch (error) {

        return {
            success: false,
            message: error.message
        };

    }

    const account = accountFile.accounts.find(
        item => item.accountId === accountId
    );

    if (!account) {
        return {
            success: false,
            message: "Saved account ID was not found."
        };
    }

    if (!isEncryptedPassword(account.password)) {
        return {
            success: false,
            message: "Account password is not AES-GCM encrypted."
        };
    }

    try {

        const decryptedPassword = await decryptPassword(
            account.password,
            githubToken
        );

        if (
            typeof decryptedPassword !== "string" ||
            decryptedPassword.length === 0
        ) {
            return {
                success: false,
                message: "Encrypted password could not be verified."
            };
        }

    } catch (error) {

        return {
            success: false,
            message: "Password decryption failed: " + error.message
        };

    }

    if (typeof account.isAdmin !== "boolean") {
        return {
            success: false,
            message: "Account admin status is invalid."
        };
    }

    return {

        success: true,

        message:
            "Account record, AES-GCM encryption, decryption, and admin status verified.",

        accountId,

        isAdmin: account.isAdmin,

        totalAccounts: accountFile.accounts.length,

        fields: [...ACCOUNT_FIELDS],

        accountPath: ACCOUNT_PATH,

        passwordStorage: "AES-256-GCM"

    };

}


/* =====================================================
   25. VERIFY GITHUB REPOSITORY ACCESS
===================================================== */

export async function verifyGitHubAccess() {

    const token = await getGitHubToken();

    const headers = getHeaders(token);

    const response = await fetch(
        `https://api.github.com/repos/${OWNER}/${REPOSITORY}`,
        {
            method: "GET",
            headers,
            cache: "no-store"
        }
    );

    if (!response.ok) {
        throw new Error(
            `GitHub repository access failed: HTTP ${response.status}.`
        );
    }

    const repository = await response.json();

    return {

        success: true,

        owner: OWNER,

        repository: repository.full_name,

        branch: BRANCH

    };

}


/* =====================================================
   26. EXPORT REGISTRATION TYPES
===================================================== */

export {
    REGISTRATION_TYPES
};
