
"use strict";

import {
    validateAccount
} from "./signup-validation.js";

import {
    SIGNUP_VALIDATION_MESSAGES as MESSAGES,
    SIGNUP_VALIDATION_PREFIXES as PREFIXES
} from "./signup-validation-messages.js";

import {
    saveAccountFiles,
    REGISTRATION_TYPES
} from "./signup-github.js";

import {
    switchSignupPage
} from "./signup-page-switch.js";


/* =====================================================
   01. DEBUG SETTINGS
===================================================== */

const DEBUG_MESSAGES = true;

const DEBUG_CONFIG = {
    showPanel: true,
    captureErrors: true,
    showTimestamps: true,
    maxEntries: 500
};


/* =====================================================
   02. ADMIN PASSWORD CONFIGURATION
===================================================== */

const OWNER = "bricemcrae2211";
const REPOSITORY = "BriceMcRae-Development-Portfolio.io";
const BRANCH = "main";

const ADMIN_PASSWORD_CONFIG = {
    passwordFile: "data/admin-password-encrypted.json"
};

const ADMIN_PASSWORD_API =
    `https://api.github.com/repos/${OWNER}/${REPOSITORY}/contents/${ADMIN_PASSWORD_CONFIG.passwordFile}?ref=${BRANCH}`;


/* =====================================================
   03. DEBUG STATE
===================================================== */

const debugEntries = [];

let debugPanel = null;
let debugOutput = null;
let debugCounter = 0;


function getTimestamp() {

    return new Date().toISOString();

}


function safeString(value) {

    if (value instanceof Error) {

        return value.message;

    }

    if (typeof value === "string") {

        return value;

    }

    try {

        return JSON.stringify(value);

    } catch {

        return String(value);

    }

}


/* =====================================================
   04. DEBUG PANEL CREATION
===================================================== */

function createDebugPanel() {

    if (!DEBUG_CONFIG.showPanel || debugPanel) {
        return;
    }

    debugPanel = document.createElement("section");

    debugPanel.id = "adminSignupDebugPanel";

    Object.assign(debugPanel.style, {

        display: "block",
        width: "100%",
        maxWidth: "100%",
        margin: "20px 0",
        padding: "15px",
        boxSizing: "border-box",
        background: "#111827",
        color: "#f9fafb",
        border: "2px solid #64748b",
        borderRadius: "8px",
        fontFamily: "Arial, sans-serif",
        fontSize: "13px",
        position: "relative",
        zIndex: "10"

    });

    const heading = document.createElement("h3");

    heading.textContent = "ADMIN SIGNUP DEBUG CONSOLE";

    Object.assign(heading.style, {

        margin: "0 0 10px",
        color: "#60a5fa",
        fontSize: "17px"

    });

    const description = document.createElement("p");

    description.textContent =
        "This panel records registration steps, GitHub responses, validation failures and JavaScript errors. Passwords, tokens and password hashes are never included.";

    Object.assign(description.style, {

        lineHeight: "1.5",
        color: "#d1d5db",
        marginBottom: "12px"

    });

    const buttonContainer = document.createElement("div");

    Object.assign(buttonContainer.style, {

        display: "flex",
        flexWrap: "wrap",
        gap: "8px",
        marginBottom: "12px"

    });

    const copyButton = document.createElement("button");

    copyButton.type = "button";

    copyButton.textContent = "COPY ALL DEBUG INFORMATION";

    Object.assign(copyButton.style, {

        padding: "10px",
        background: "#2563eb",
        color: "#ffffff",
        border: "none",
        borderRadius: "5px",
        cursor: "pointer",
        fontWeight: "bold"

    });

    copyButton.addEventListener("click", copyDebugInformation);

    const clearButton = document.createElement("button");

    clearButton.type = "button";

    clearButton.textContent = "CLEAR DEBUG INFORMATION";

    Object.assign(clearButton.style, {

        padding: "10px",
        background: "#475569",
        color: "#ffffff",
        border: "none",
        borderRadius: "5px",
        cursor: "pointer",
        fontWeight: "bold"

    });

    clearButton.addEventListener("click", clearDebugInformation);

    const output = document.createElement("pre");

    output.id = "adminSignupDebugOutput";

    Object.assign(output.style, {

        display: "block",
        width: "100%",
        maxHeight: "450px",
        minHeight: "180px",
        overflow: "auto",
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere",
        padding: "12px",
        boxSizing: "border-box",
        background: "#030712",
        color: "#d1fae5",
        border: "1px solid #374151",
        borderRadius: "5px",
        fontSize: "12px",
        lineHeight: "1.6",
        margin: "0"

    });

    const copyStatus = document.createElement("div");

    copyStatus.id = "adminSignupDebugCopyStatus";

    copyStatus.textContent = "Debug console ready.";

    Object.assign(copyStatus.style, {

        marginTop: "10px",
        color: "#93c5fd",
        fontWeight: "bold"

    });

    buttonContainer.append(
        copyButton,
        clearButton
    );

    debugPanel.append(
        heading,
        description,
        buttonContainer,
        output,
        copyStatus
    );

    debugOutput = output;

    return debugPanel;

}


/* =====================================================
   05. DEBUG OUTPUT
===================================================== */

function refreshDebugOutput() {

    if (!debugOutput) {
        return;
    }

    debugOutput.textContent = debugEntries
        .map(entry => {

            return (
                "[" + entry.time + "] " +
                "[" + entry.status + "] " +
                "[" + entry.category + "] " +
                entry.message
            );

        })
        .join("\n");

    debugOutput.scrollTop =
        debugOutput.scrollHeight;

}


function debugLog(
    category,
    status,
    message,
    details = null
) {

    if (!DEBUG_MESSAGES) {
        return;
    }

    debugCounter++;

    const timestamp = getTimestamp();

    const entry = {

        number: debugCounter,

        time: DEBUG_CONFIG.showTimestamps
            ? timestamp
            : "--",

        category,

        status,

        message: safeString(message),

        details: details === null
            ? null
            : safeString(details)

    };

    debugEntries.push(entry);

    if (debugEntries.length > DEBUG_CONFIG.maxEntries) {

        debugEntries.shift();

    }

    const consoleMessage =
        `[ADMIN SIGNUP] [${status}] [${category}] ${message}`;

    if (status === "FAIL") {

        console.error(consoleMessage, details || "");

    } else if (status === "WARNING") {

        console.warn(consoleMessage, details || "");

    } else {

        console.log(consoleMessage, details || "");

    }

    refreshDebugOutput();

}


function logStep(message, details = null) {

    debugLog("REGISTRATION", "PASS", message, details);

}


function logFailure(message, details = null) {

    debugLog("REGISTRATION", "FAIL", message, details);

}


function logWarning(message, details = null) {

    debugLog("REGISTRATION", "WARNING", message, details);

}


function debugError(message, error) {

    debugLog(
        "JAVASCRIPT ERROR",
        "FAIL",
        message,
        error instanceof Error
            ? {
                name: error.name,
                message: error.message,
                stack: error.stack
            }
            : safeString(error)
    );

}


/* =====================================================
   06. COPY DEBUG INFORMATION
===================================================== */

function buildDebugReport() {

    const report = [];

    report.push("========================================");
    report.push("ADMIN SIGNUP DEBUG REPORT");
    report.push("========================================");

    report.push("Generated: " + getTimestamp());

    report.push("Website: " + location.origin + location.pathname);

    report.push("Browser: " + navigator.userAgent);

    report.push("Secure Context: " + window.isSecureContext);

    report.push("Web Crypto Available: " +
        Boolean(globalThis.crypto?.subtle));

    report.push("Repository: " + OWNER + "/" + REPOSITORY);

    report.push("Branch: " + BRANCH);

    report.push("Admin Password File: " +
        ADMIN_PASSWORD_CONFIG.passwordFile);

    report.push("Total Debug Entries: " + debugEntries.length);

    report.push("");

    report.push("========================================");
    report.push("REGISTRATION LOG");
    report.push("========================================");

    debugEntries.forEach(entry => {

        report.push(
            "[" + entry.time + "] " +
            "[" + entry.status + "] " +
            "[" + entry.category + "] " +
            entry.message
        );

        if (entry.details) {

            report.push("DETAILS: " + entry.details);

        }

        report.push("");

    });

    report.push("========================================");
    report.push("END OF DEBUG REPORT");
    report.push("========================================");

    return report.join("\n");

}


async function copyDebugInformation() {

    const report = buildDebugReport();

    const statusElement =
        document.getElementById("adminSignupDebugCopyStatus");

    try {

        if (navigator.clipboard && window.isSecureContext) {

            await navigator.clipboard.writeText(report);

        } else {

            const temporaryTextarea =
                document.createElement("textarea");

            temporaryTextarea.value = report;

            temporaryTextarea.style.position = "fixed";
            temporaryTextarea.style.opacity = "0";

            document.body.appendChild(temporaryTextarea);

            temporaryTextarea.select();

            const copied =
                document.execCommand("copy");

            temporaryTextarea.remove();

            if (!copied) {

                throw new Error(
                    "Browser clipboard fallback failed."
                );

            }

        }

        if (statusElement) {

            statusElement.textContent =
                "SUCCESS: All debug information copied. Paste it into ChatGPT.";

            statusElement.style.color = "#4ade80";

        }

        console.log(
            "[ADMIN SIGNUP] Debug report copied."
        );

    } catch (error) {

        if (statusElement) {

            statusElement.textContent =
                "COPY FAILED: " + error.message;

            statusElement.style.color = "#f87171";

        }

        console.error(
            "[ADMIN SIGNUP] Could not copy debug report.",
            error
        );

    }

}


/* =====================================================
   07. CLEAR DEBUG INFORMATION
===================================================== */

function clearDebugInformation() {

    debugEntries.length = 0;

    debugCounter = 0;

    debugLog(
        "DEBUG CONSOLE",
        "PASS",
        "Debug console cleared. New entries will be recorded."
    );

}


/* =====================================================
   08. SHOW RESULT MESSAGE
===================================================== */

function showMessage(
    registrationMessage,
    message,
    successful = false
) {

    registrationMessage.textContent = message;

    registrationMessage.style.display = "block";

    registrationMessage.style.color =
        successful ? "#27ae60" : "#e74c3c";

    debugLog(
        "USER MESSAGE",
        successful ? "PASS" : "FAIL",
        message
    );

}


/* =====================================================
   09. CHECK GITHUB RESPONSE
===================================================== */

async function checkGitHubResponse(response) {

    debugLog(
        "GITHUB API",
        response.ok ? "PASS" : "FAIL",
        "GitHub returned HTTP " + response.status,
        {
            status: response.status,
            statusText: response.statusText,
            url: response.url,
            requestId: response.headers.get("x-github-request-id"),
            rateLimitRemaining: response.headers.get("x-ratelimit-remaining")
        }
    );

    if (response.ok) {
        return;
    }

    let errorData = {};

    try {

        errorData = await response.json();

    } catch (error) {

        logWarning(
            "GitHub error response could not be decoded as JSON.",
            error.message
        );

    }

    const githubMessage =
        errorData.message || "Unknown GitHub error.";

    if (response.status === 401) {

        throw new Error(
            "GitHub authentication failed (HTTP 401). " +
            githubMessage
        );

    }

    if (response.status === 403) {

        throw new Error(
            "GitHub denied access (HTTP 403). " +
            githubMessage
        );

    }

    if (response.status === 404) {

        throw new Error(
            "Admin password file was not found (HTTP 404). " +
            githubMessage
        );

    }

    throw new Error(
        "GitHub request failed (HTTP " +
        response.status +
        "). " +
        githubMessage
    );

}


/* =====================================================
   10. LOAD ADMIN PASSWORD FILE
===================================================== */

async function loadAdminPasswordFile() {

    logStep(
        "Starting GitHub admin password file request.",
        ADMIN_PASSWORD_CONFIG.passwordFile
    );

    let response;

    try {

        response = await fetch(
            ADMIN_PASSWORD_API,
            {
                method: "GET",
                cache: "no-store",
                headers: {
                    Accept: "application/vnd.github+json"
                }
            }
        );

    } catch (error) {

        debugError(
            "Could not connect to GitHub while loading admin password file.",
            error
        );

        throw new Error(
            "GitHub network request failed. Check your internet connection, repository name, and browser console."
        );

    }

    await checkGitHubResponse(response);

    logStep(
        "GitHub admin password file was retrieved."
    );

    let file;

    try {

        file = await response.json();

    } catch (error) {

        debugError(
            "GitHub returned invalid file response JSON.",
            error
        );

        throw new Error(
            "GitHub returned invalid JSON for the file response."
        );

    }

    if (!file.content) {

        throw new Error(
            "Admin password file contains no content."
        );

    }

    if (file.encoding !== "base64") {

        logWarning(
            "GitHub file encoding was not reported as base64.",
            file.encoding
        );

    }

    logStep(
        "Admin password file content received.",
        {
            encoding: file.encoding,
            size: file.size,
            sha: file.sha,
            path: file.path
        }
    );

    let decoded;

    try {

        decoded = atob(
            file.content.replace(/\s/g, "")
        );

    } catch (error) {

        debugError(
            "Could not decode admin password file Base64 content.",
            error
        );

        throw new Error(
            "Admin password file contains invalid Base64 content."
        );

    }

    const bytes = Uint8Array.from(
        decoded,
        character => character.charCodeAt(0)
    );

    let savedData;

    try {

        savedData = JSON.parse(
            new TextDecoder().decode(bytes)
        );

    } catch (error) {

        debugError(
            "Admin password file JSON parsing failed.",
            error
        );

        throw new Error(
            "Admin password file contains invalid JSON."
        );

    }

    logStep(
        "Admin password file JSON parsed successfully."
    );

    return savedData;

}


/* =====================================================
   11. VERIFY ADMIN SETUP PASSWORD
===================================================== */

async function verifyAdminSetupPassword(
    password,
    savedData
) {

    debugLog(
        "PASSWORD VERIFICATION",
        "PASS",
        "Starting admin setup password format verification."
    );

    const savedPassword = savedData?.password;

    if (savedData?.version !== 1) {

        throw new Error(
            "Invalid password file version. Expected version 1."
        );

    }

    if (savedPassword?.algorithm !== "PBKDF2-SHA256") {

        throw new Error(
            "Unsupported password algorithm. Expected PBKDF2-SHA256."
        );

    }

    if (!Array.isArray(savedPassword.salt)) {

        throw new Error(
            "Password salt is not an array."
        );

    }

    if (!Array.isArray(savedPassword.hash)) {

        throw new Error(
            "Password hash is not an array."
        );

    }

    if (!Number.isInteger(savedPassword.iterations)) {

        throw new Error(
            "Password iterations must be an integer."
        );

    }

    if (savedPassword.iterations < 1) {

        throw new Error(
            "Password iterations must be greater than zero."
        );

    }

    if (savedPassword.salt.length === 0) {

        throw new Error(
            "Password salt is empty."
        );

    }

    if (savedPassword.hash.length !== 32) {

        throw new Error(
            "Password hash must contain exactly 32 bytes."
        );

    }

    if (
        savedPassword.salt.some(
            value =>
                !Number.isInteger(value) ||
                value < 0 ||
                value > 255
        )
    ) {

        throw new Error(
            "Password salt contains invalid byte values."
        );

    }

    if (
        savedPassword.hash.some(
            value =>
                !Number.isInteger(value) ||
                value < 0 ||
                value > 255
        )
    ) {

        throw new Error(
            "Password hash contains invalid byte values."
        );

    }

    logStep(
        "Password file format is valid.",
        {
            version: savedData.version,
            algorithm: savedPassword.algorithm,
            saltLength: savedPassword.salt.length,
            hashLength: savedPassword.hash.length,
            iterations: savedPassword.iterations
        }
    );

    if (!globalThis.crypto?.subtle) {

        throw new Error(
            "Secure password verification requires HTTPS or localhost."
        );

    }

    logStep(
        "Web Crypto API is available."
    );

    let key;

    try {

        key = await crypto.subtle.importKey(
            "raw",
            new TextEncoder().encode(password),
            "PBKDF2",
            false,
            ["deriveBits"]
        );

    } catch (error) {

        debugError(
            "Could not import password into Web Crypto.",
            error
        );

        throw new Error(
            "Could not initialize password verification."
        );

    }

    logStep(
        "Password key imported successfully."
    );

    let result;

    try {

        result = await crypto.subtle.deriveBits(
            {
                name: "PBKDF2",
                salt: new Uint8Array(savedPassword.salt),
                iterations: savedPassword.iterations,
                hash: "SHA-256"
            },
            key,
            256
        );

    } catch (error) {

        debugError(
            "PBKDF2 password hash calculation failed.",
            error
        );

        throw new Error(
            "Could not calculate the admin password verification hash."
        );

    }

    const calculatedHash =
        new Uint8Array(result);

    const expectedHash =
        new Uint8Array(savedPassword.hash);

    let difference = 0;

    for (
        let i = 0;
        i < calculatedHash.length;
        i++
    ) {

        difference |=
            calculatedHash[i] ^ expectedHash[i];

    }

    const matches = difference === 0;

    debugLog(
        "PASSWORD VERIFICATION",
        matches ? "PASS" : "FAIL",
        matches
            ? "Admin setup password matches."
            : "Admin setup password does not match."
    );

    return matches;

}


/* =====================================================
   12. CHECK ADMIN SETUP PASSWORD
===================================================== */

async function checkAdminSetupPassword(
    adminSetupPassword,
    registrationMessage
) {

    const password = adminSetupPassword.value;

    if (!password.trim()) {

        adminSetupPassword.setAttribute(
            "aria-invalid",
            "true"
        );

        showMessage(
            registrationMessage,
            PREFIXES.password +
            "Admin setup password is required.",
            false
        );

        adminSetupPassword.focus();

        logFailure(
            "Admin setup password field is empty."
        );

        return false;

    }

    debugLog(
        "PASSWORD VERIFICATION",
        "PASS",
        "Admin setup password field is populated. Password contents are not recorded."
    );

    const savedData =
        await loadAdminPasswordFile();

    const matches =
        await verifyAdminSetupPassword(
            password,
            savedData
        );

    if (!matches) {

        adminSetupPassword.setAttribute(
            "aria-invalid",
            "true"
        );

        showMessage(
            registrationMessage,
            PREFIXES.password +
            "Admin setup password is incorrect.",
            false
        );

        adminSetupPassword.focus();

        return false;

    }

    adminSetupPassword.setAttribute(
        "aria-invalid",
        "false"
    );

    logStep(
        "Admin setup password successfully verified."
    );

    return true;

}


/* =====================================================
   13. MAIN ADMIN SIGNUP
===================================================== */

document.addEventListener("DOMContentLoaded", function () {

    debugLog(
        "INITIALIZATION",
        "PASS",
        "Admin signup controller initialization started."
    );

    const adminSignUpForm =
        document.getElementById("adminSignUpForm");

    const adminUsername =
        document.getElementById("adminUsername");

    const adminEmail =
        document.getElementById("adminEmail");

    const adminPassword =
        document.getElementById("adminPassword");

    const adminConfirmPassword =
        document.getElementById("adminConfirmPassword");

    const adminSetupPassword =
        document.getElementById("adminSetupPassword");

    const createAdminAccountButton =
        document.getElementById("createAdminAccountButton");


    /* =============================================
       14. CHECK HTML ELEMENTS
    ============================================= */

    const requiredElements = {

        adminSignUpForm,
        adminUsername,
        adminEmail,
        adminPassword,
        adminConfirmPassword,
        adminSetupPassword,
        createAdminAccountButton

    };

    const missingElements =
        Object.entries(requiredElements)
            .filter(([, element]) => !element)
            .map(([name]) => name);

    if (missingElements.length > 0) {

        logFailure(
            "Required HTML elements were not found.",
            missingElements
        );

        return;

    }

    logStep(
        "All required admin signup HTML elements were found."
    );


    /* =============================================
       15. INSERT DEBUG PANEL
    ============================================= */

    const panel = createDebugPanel();

    if (panel) {

        adminSignUpForm.insertAdjacentElement(
            "afterend",
            panel
        );

        logStep(
            "Visible debug panel successfully created."
        );

    }


    /* =============================================
       16. RESULT MESSAGE
    ============================================= */

    const registrationMessage =
        document.createElement("div");

    registrationMessage.id =
        "adminSignUpRegistrationMessage";

    registrationMessage.setAttribute("role", "status");

    registrationMessage.setAttribute("aria-live", "polite");

    Object.assign(registrationMessage.style, {

        display: "none",
        marginTop: "10px",
        marginBottom: "10px",
        fontSize: "13px",
        fontWeight: "600",
        lineHeight: "1.5",
        width: "100%",
        boxSizing: "border-box"

    });

    adminConfirmPassword.insertAdjacentElement(
        "afterend",
        registrationMessage
    );


    /* =============================================
       17. CLEAR MESSAGE
    ============================================= */

    function clearMessage() {

        registrationMessage.textContent = "";

        registrationMessage.style.display = "none";

        const inputs = [

            adminUsername,
            adminEmail,
            adminPassword,
            adminConfirmPassword,
            adminSetupPassword

        ];

        inputs.forEach(input => {

            input.removeAttribute("aria-invalid");

        });

    }


    /* =============================================
       18. VALIDATE ACCOUNT INFORMATION
    ============================================= */

    function validateAdminAccountInformation() {

        try {

            validateAccount(
                adminUsername.value,
                adminEmail.value,
                adminPassword.value,
                adminConfirmPassword.value
            );

            logStep(
                "Account username, email and password validation passed."
            );

            return {
                valid: true,
                error: null
            };

        } catch (error) {

            debugError(
                "Account information validation failed.",
                error
            );

            const field =
                error.field || "general";

            const prefixes =
                PREFIXES[field] || PREFIXES.general;

            const message =
                error.message || MESSAGES.REQUIRED;

            showMessage(
                registrationMessage,
                prefixes + message,
                false
            );

            const fieldElements = {

                username: adminUsername,
                email: adminEmail,
                password: adminPassword,
                confirmation: adminConfirmPassword

            };

            const invalidElement =
                fieldElements[field];

            if (invalidElement) {

                invalidElement.setAttribute(
                    "aria-invalid",
                    "true"
                );

                invalidElement.focus();

            }

            return {
                valid: false,
                error
            };

        }

    }


    /* =============================================
       19. REGISTRATION STATE
    ============================================= */

    let operationInProgress = false;


    /* =============================================
       20. CREATE ADMIN ACCOUNT
    ============================================= */

    async function checkAdminPassword(event) {

        if (event) {

            event.preventDefault();

        }

        if (operationInProgress) {

            logWarning(
                "Duplicate registration submission prevented."
            );

            return;

        }

        clearMessage();

        debugLog(
            "REGISTRATION",
            "PASS",
            "Admin account registration started."
        );


        /* =====================================
           STEP 1: VALIDATE ACCOUNT
        ===================================== */

        const accountValidation =
            validateAdminAccountInformation();

        if (!accountValidation.valid) {

            logFailure(
                "Registration stopped because account validation failed."
            );

            return;

        }


        /* =====================================
           STEP 2: LOCK SUBMISSION
        ===================================== */

        operationInProgress = true;

        createAdminAccountButton.disabled = true;

        createAdminAccountButton.textContent =
            "Validating Registration...";

        try {

            /* =================================
               STEP 3: VERIFY ADMIN PASSWORD
            ================================= */

            debugLog(
                "REGISTRATION",
                "PASS",
                "Starting administrator setup password verification."
            );

            const adminPasswordValid =
                await checkAdminSetupPassword(
                    adminSetupPassword,
                    registrationMessage
                );

            if (!adminPasswordValid) {

                logFailure(
                    "Registration stopped because admin setup password verification failed."
                );

                return;

            }


            /* =================================
               STEP 4: BUILD ACCOUNT
            ================================= */

            const account = {

                username: adminUsername.value.trim(),

                email: adminEmail.value.trim(),

                password: adminPassword.value

            };

            logStep(
                "Administrator account data prepared. Sensitive values excluded from debug report.",
                {
                    usernameProvided: Boolean(account.username),
                    emailProvided: Boolean(account.email),
                    passwordProvided: Boolean(account.password)
                }
            );


            /* =================================
               STEP 5: SAVE ACCOUNT TO GITHUB
            ================================= */

            createAdminAccountButton.textContent =
                "Creating Admin Account...";

            debugLog(
                "GITHUB ACCOUNT SAVE",
                "PASS",
                "Calling saveAccountFiles with ADMIN registration type."
            );

            let result;

            try {

                result = await saveAccountFiles(
                    account,
                    REGISTRATION_TYPES.ADMIN
                );

            } catch (error) {

                debugError(
                    "saveAccountFiles threw an exception.",
                    error
                );

                throw error;

            }


            /* =================================
               STEP 6: CHECK SAVE RESULT
            ================================= */

            if (!result || result.success !== true) {

                debugLog(
                    "GITHUB ACCOUNT SAVE",
                    "FAIL",
                    "GitHub account saver did not confirm success.",
                    {
                        resultReceived: Boolean(result),
                        success: result?.success,
                        isAdmin: result?.isAdmin,
                        resultType: typeof result
                    }
                );

                throw new Error(
                    "The admin account could not be confirmed as saved."
                );

            }

            logStep(
                "GitHub account saver reported successful registration."
            );

            if (result.isAdmin !== true) {

                logFailure(
                    "Account was saved, but administrator status was not confirmed.",
                    {
                        success: result.success,
                        isAdmin: result.isAdmin
                    }
                );

                throw new Error(
                    "The saved account does not have administrator status."
                );

            }

            logStep(
                "Administrator permission was confirmed by the account saver."
            );


            /* =================================
               STEP 7: SUCCESS
            ================================= */

            showMessage(
                registrationMessage,
                "Admin account created successfully.",
                true
            );

            logStep(
                "ADMIN ACCOUNT REGISTRATION COMPLETED SUCCESSFULLY."
            );

            adminSetupPassword.value = "";


            /* =================================
               STEP 8: SWITCH SIGNUP PAGE
            ================================= */

            logStep(
                "Calling signup page switch function."
            );

            try {

                switchSignupPage();

                logStep(
                    "Signup page switch function executed."
                );

            } catch (error) {

                debugError(
                    "Signup page switch failed after successful registration.",
                    error
                );

                showMessage(
                    registrationMessage,
                    "Admin account was created, but the signup page could not switch. " +
                    error.message,
                    false
                );

            }

        } catch (error) {

            debugError(
                "Admin account creation failed.",
                error
            );

            showMessage(
                registrationMessage,
                PREFIXES.general +
                (
                    error.message ||
                    "Admin account creation failed."
                ),
                false
            );

        } finally {

            operationInProgress = false;

            createAdminAccountButton.disabled = false;

            createAdminAccountButton.textContent =
                "Create Admin Account";

            logStep(
                "Registration operation finished. Submission lock released."
            );

        }

    }


    /* =============================================
       21. GLOBAL JAVASCRIPT ERRORS
    ============================================= */

    if (DEBUG_CONFIG.captureErrors) {

        window.addEventListener(
            "error",
            function (event) {

                debugError(
                    "Uncaught browser JavaScript error.",
                    {
                        message: event.message,
                        filename: event.filename,
                        line: event.lineno,
                        column: event.colno
                    }
                );

            }
        );

        window.addEventListener(
            "unhandledrejection",
            function (event) {

                debugError(
                    "Unhandled JavaScript promise rejection.",
                    event.reason
                );

            }
        );

        logStep(
            "Global JavaScript error listeners installed."
        );

    }


    /* =============================================
       22. INPUT EVENTS
    ============================================= */

    const inputs = [

        adminUsername,
        adminEmail,
        adminPassword,
        adminConfirmPassword,
        adminSetupPassword

    ];

    inputs.forEach(input => {

        input.addEventListener(
            "input",
            clearMessage
        );

    });

    logStep(
        "Registration input listeners connected."
    );


    /* =============================================
       23. BUTTON EVENT
    ============================================= */

    createAdminAccountButton.addEventListener(
        "click",
        checkAdminPassword
    );

    logStep(
        "Admin registration button listener connected."
    );


    /* =============================================
       24. FORM SUBMISSION EVENT
    ============================================= */

    adminSignUpForm.addEventListener(
        "submit",
        checkAdminPassword
    );

    logStep(
        "Admin signup form submission listener connected."
    );


    /* =============================================
       25. INITIALIZATION REPORT
    ============================================= */

    logStep(
        "Admin signup controller loaded successfully."
    );

    logStep(
        "Existing signup validator connected."
    );

    logStep(
        "GitHub account saver connected."
    );

    logStep(
        "Signup page switch connected."
    );

    logStep(
        "Admin password file configured: " +
        ADMIN_PASSWORD_CONFIG.passwordFile
    );

    debugLog(
        "INITIALIZATION",
        "PASS",
        "ADMIN SIGNUP DEBUGGING READY. Submit the registration form to begin testing."
    );

});
