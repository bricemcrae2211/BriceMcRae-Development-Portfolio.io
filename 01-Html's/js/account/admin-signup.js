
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

const DEBUG_MESSAGES = false;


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
   03. DEBUG
===================================================== */

function logStep(message) {

    if (DEBUG_MESSAGES) {
        console.log("[ADMIN SIGNUP] " + message);
    }

}

function debugError(message, error) {

    if (DEBUG_MESSAGES) {
        console.error("[ADMIN SIGNUP] " + message, error);
    }

}


/* =====================================================
   04. ADMIN SIGNUP
===================================================== */

document.addEventListener("DOMContentLoaded", function () {

    /* =============================================
       HTML ELEMENTS
    ============================================= */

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
       CHECK REQUIRED ELEMENTS
    ============================================= */

    if (
        !adminSignUpForm ||
        !adminUsername ||
        !adminEmail ||
        !adminPassword ||
        !adminConfirmPassword ||
        !adminSetupPassword ||
        !createAdminAccountButton
    ) {

        console.error(
            "ADMIN SIGNUP ERROR: Required HTML elements were not found."
        );

        return;

    }


    /* =============================================
       05. RESULT MESSAGE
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
       06. SHOW MESSAGE
    ============================================= */

    function showMessage(message, successful = false) {

        registrationMessage.textContent = message;

        registrationMessage.style.display = "block";

        registrationMessage.style.color =
            successful ? "#27ae60" : "#e74c3c";

    }


    /* =============================================
       07. CLEAR MESSAGE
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
       08. VALIDATE ACCOUNT INFORMATION
    ============================================= */

    function validateAdminAccountInformation() {

        try {

            validateAccount(
                adminUsername.value,
                adminEmail.value,
                adminPassword.value,
                adminConfirmPassword.value
            );

            logStep("Account information is valid.");

            return {
                valid: true,
                error: null
            };

        } catch (error) {

            debugError(
                "Account validation failed.",
                error
            );

            const field = error.field || "general";

            const prefixes =
                PREFIXES[field] || PREFIXES.general;

            const message =
                error.message || MESSAGES.REQUIRED;

            showMessage(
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
       09. CHECK GITHUB RESPONSE
    ============================================= */

    async function checkGitHubResponse(response) {

        if (response.ok) {
            return;
        }

        let errorData = {};

        try {
            errorData = await response.json();
        } catch {
            errorData = {};
        }

        if (response.status === 401) {

            throw new Error(
                "GitHub authentication failed (HTTP 401)."
            );

        }

        if (response.status === 403) {

            throw new Error(
                "GitHub denied access (HTTP 403)."
            );

        }

        if (response.status === 404) {

            throw new Error(
                "Admin password file was not found."
            );

        }

        throw new Error(
            "GitHub request failed (HTTP " +
            response.status +
            "). " +
            (errorData.message || "Unknown GitHub error.")
        );

    }


    /* =============================================
       10. LOAD ADMIN PASSWORD FILE
    ============================================= */

    async function loadAdminPasswordFile() {

        logStep("Loading admin password file.");

        const response = await fetch(
            ADMIN_PASSWORD_API,
            {
                method: "GET",
                cache: "no-store",
                headers: {
                    Accept: "application/vnd.github+json"
                }
            }
        );

        await checkGitHubResponse(response);

        const file = await response.json();

        if (!file.content) {

            throw new Error(
                "Admin password file contains no content."
            );

        }

        const decoded = atob(
            file.content.replace(/\s/g, "")
        );

        const bytes = Uint8Array.from(
            decoded,
            character => character.charCodeAt(0)
        );

        try {

            return JSON.parse(
                new TextDecoder().decode(bytes)
            );

        } catch {

            throw new Error(
                "Admin password file contains invalid JSON."
            );

        }

    }


    /* =============================================
       11. VERIFY ADMIN SETUP PASSWORD
    ============================================= */

    async function verifyAdminSetupPassword(
        password,
        savedData
    ) {

        const savedPassword = savedData?.password;

        if (
            savedData?.version !== 1 ||
            savedPassword?.algorithm !== "PBKDF2-SHA256" ||
            !Array.isArray(savedPassword.salt) ||
            !Array.isArray(savedPassword.hash) ||
            !Number.isInteger(savedPassword.iterations) ||
            savedPassword.iterations < 1 ||
            savedPassword.salt.length === 0 ||
            savedPassword.hash.length !== 32 ||
            savedPassword.salt.some(
                value =>
                    !Number.isInteger(value) ||
                    value < 0 ||
                    value > 255
            ) ||
            savedPassword.hash.some(
                value =>
                    !Number.isInteger(value) ||
                    value < 0 ||
                    value > 255
            )
        ) {

            throw new Error(
                "Saved admin password file has an invalid format."
            );

        }

        if (!globalThis.crypto?.subtle) {

            throw new Error(
                "Secure password verification requires HTTPS or localhost."
            );

        }

        const key = await crypto.subtle.importKey(
            "raw",
            new TextEncoder().encode(password),
            "PBKDF2",
            false,
            ["deriveBits"]
        );

        const result = await crypto.subtle.deriveBits(
            {
                name: "PBKDF2",
                salt: new Uint8Array(savedPassword.salt),
                iterations: savedPassword.iterations,
                hash: "SHA-256"
            },
            key,
            256
        );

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

        return difference === 0;

    }


    /* =============================================
       12. CHECK ADMIN SETUP PASSWORD
    ============================================= */

    async function checkAdminSetupPassword() {

        const password =
            adminSetupPassword.value;

        if (!password.trim()) {

            adminSetupPassword.setAttribute(
                "aria-invalid",
                "true"
            );

            showMessage(
                PREFIXES.password +
                "Admin setup password is required.",
                false
            );

            adminSetupPassword.focus();

            return false;

        }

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

        logStep("Admin setup password is correct.");

        return true;

    }


    /* =============================================
       13. REGISTRATION STATE
    ============================================= */

    let operationInProgress = false;


    /* =============================================
       14. CREATE ADMIN ACCOUNT
    ============================================= */

    async function checkAdminPassword(event) {

        if (event) {

            event.preventDefault();
            event.stopPropagation();

        }

        if (operationInProgress) {
            return;
        }

        clearMessage();

        /* =====================================
           STEP 1: VALIDATE ACCOUNT INFORMATION
        ===================================== */

        const accountValidation =
            validateAdminAccountInformation();

        if (!accountValidation.valid) {

            logStep("Account validation failed.");

            return;

        }


        /* =====================================
           STEP 2: PREVENT DUPLICATE SUBMISSIONS
        ===================================== */

        operationInProgress = true;

        createAdminAccountButton.disabled = true;

        createAdminAccountButton.textContent =
            "Validating Registration...";

        try {

            /* =================================
               STEP 3: VERIFY ADMIN SETUP PASSWORD
            ================================= */

            const adminPasswordValid =
                await checkAdminSetupPassword();

            if (!adminPasswordValid) {

                return;

            }


            /* =================================
               STEP 4: BUILD ACCOUNT INFORMATION
            ================================= */

            const account = {

                username: adminUsername.value.trim(),

                email: adminEmail.value.trim(),

                password: adminPassword.value

            };


            /* =================================
               STEP 5: SAVE AS ADMIN
            ================================= */

            createAdminAccountButton.textContent =
                "Creating Admin Account...";

            logStep("Saving administrator account.");

            const result = await saveAccountFiles(
                account,
                REGISTRATION_TYPES.ADMIN
            );


            /* =================================
               STEP 6: CHECK SAVE RESULT
            ================================= */

            if (!result || result.success !== true) {

                throw new Error(
                    "The admin account could not be confirmed as saved."
                );

            }

            if (result.isAdmin !== true) {

                throw new Error(
                    "The saved account does not have administrator status."
                );

            }


            /* =================================
               STEP 7: SUCCESS
            ================================= */

            showMessage(
                "Admin account created successfully. " 
                
            );

            logStep(
                "Admin account successfully created and verified."
            );

            adminSetupPassword.value = "";


            /* =================================
               STEP 8: SWITCH SIGNUP PAGE

               Uses signup-page-switch.js.

               Reloads the current page only after
               successful admin registration.
            ================================= */

            switchSignupPage();

        } catch (error) {

            debugError(
                "Admin account creation failed.",
                error
            );

            showMessage(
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

        }

    }


    /* =============================================
       15. INPUT EVENTS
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


    /* =============================================
       16. BUTTON EVENT
    ============================================= */

    createAdminAccountButton.addEventListener(
        "click",
        checkAdminPassword
    );


    /* =============================================
       17. FORM SUBMISSION EVENT
    ============================================= */

    adminSignUpForm.addEventListener(
        "submit",
        checkAdminPassword
    );


    /* =============================================
       18. DEBUG INFORMATION
    ============================================= */

    if (DEBUG_MESSAGES) {

        console.log(
            "[ADMIN SIGNUP] Admin signup controller loaded."
        );

        console.log(
            "[ADMIN SIGNUP] Existing signup validator connected."
        );

        console.log(
            "[ADMIN SIGNUP] GitHub account saver connected."
        );

        console.log(
            "[ADMIN SIGNUP] Signup page switch connected."
        );

        console.log(
            "[ADMIN SIGNUP] Password file:",
            ADMIN_PASSWORD_CONFIG.passwordFile
        );

    }

});
