
"use strict";

import {
    validateAccount
} from "./signup-validation.js";

import {
    SIGNUP_VALIDATION_MESSAGES as MESSAGES,
    SIGNUP_VALIDATION_PREFIXES as PREFIXES
} from "./signup-validation-messages.js";

import {
    saveAccountFiles
} from "./signup-github.js";

import {
    switchSignupPage
} from "./signup-page-switch.js";


/* =====================================================
   01. DEBUG SETTINGS
===================================================== */

const DEBUG_MESSAGES = false;


/* =====================================================
   02. DEBUG CONTROLS
===================================================== */

function logStep(message) {

    if (DEBUG_MESSAGES) {
        console.log("[SIGN UP] " + message);
    }

}

function debugError(message, error) {

    if (DEBUG_MESSAGES) {
        console.error("[SIGN UP] " + message, error);
    }

}


/* =====================================================
   03. SIGNUP CONTROLLER
===================================================== */

document.addEventListener(
    "DOMContentLoaded",
    function () {

        /* =============================================
           03.1 HTML ELEMENTS
        ============================================= */

        const signUpForm =
            document.getElementById("signUpForm");

        const signUpUsername =
            document.getElementById("signUpUsername");

        const signUpEmail =
            document.getElementById("signUpEmail");

        const signUpPassword =
            document.getElementById("signUpPassword");

        const confirmPassword =
            document.getElementById("confirmPassword");

        if (
            !signUpForm ||
            !signUpUsername ||
            !signUpEmail ||
            !signUpPassword ||
            !confirmPassword
        ) {

            debugError(
                "Required signup elements are missing.",
                new Error("Signup HTML elements not found.")
            );

            return;

        }

        signUpForm.noValidate = true;


        /* =============================================
           03.2 INTERNAL STATE
        ============================================= */

        let operationInProgress = false;


        /* =============================================
           03.3 INPUT COLLECTION
        ============================================= */

        const inputs = {

            username: signUpUsername,

            email: signUpEmail,

            password: signUpPassword,

            confirmation: confirmPassword

        };


        /* =============================================
           03.4 REGISTRATION MESSAGE
        ============================================= */

        const registrationMessage =
            document.createElement("div");

        registrationMessage.id =
            "signUpRegistrationMessage";

        registrationMessage.setAttribute(
            "role",
            "alert"
        );

        registrationMessage.setAttribute(
            "aria-live",
            "polite"
        );

        registrationMessage.style.display = "none";
        registrationMessage.style.marginTop = "10px";
        registrationMessage.style.marginBottom = "10px";
        registrationMessage.style.fontSize = "13px";
        registrationMessage.style.fontWeight = "600";
        registrationMessage.style.lineHeight = "1.5";
        registrationMessage.style.width = "100%";
        registrationMessage.style.boxSizing = "border-box";

        confirmPassword.insertAdjacentElement(
            "afterend",
            registrationMessage
        );


        /* =============================================
           03.5 DISPLAY MESSAGE
        ============================================= */

        function showMessage(
            message,
            successful = false
        ) {

            registrationMessage.textContent = message;

            registrationMessage.style.display = "block";

            registrationMessage.style.color =
                successful ? "#27ae60" : "#e74c3c";

            registrationMessage.setAttribute(
                "data-status",
                successful ? "success" : "error"
            );

        }


        /* =============================================
           03.6 CLEAR MESSAGE
        ============================================= */

        function clearMessage() {

            registrationMessage.textContent = "";

            registrationMessage.style.display = "none";

            registrationMessage.removeAttribute(
                "data-status"
            );

            Object.values(inputs).forEach(input => {

                input.removeAttribute("aria-invalid");

            });

        }


        /* =============================================
           03.7 DISPLAY VALIDATION ERROR
        ============================================= */

        function displayValidationError(error) {

            const field = error.field || "general";

            const message =
                error.message || MESSAGES.REQUIRED;

            const prefix =
                PREFIXES[field] || PREFIXES.general;

            const input = inputs[field];

            if (input) {

                input.setAttribute(
                    "aria-invalid",
                    "true"
                );

            }

            showMessage(prefix + message);

            if (input) {
                input.focus();
            }

        }


        /* =============================================
           03.8 CLEAR ERRORS WHEN INPUT CHANGES
        ============================================= */

        Object.values(inputs).forEach(input => {

            input.addEventListener(
                "input",
                clearMessage
            );

        });


        /* =============================================
           03.9 VALIDATE FORM
        ============================================= */

        function validateRegistration() {

            return validateAccount(
                signUpUsername.value,
                signUpEmail.value,
                signUpPassword.value,
                confirmPassword.value
            );

        }


        /* =============================================
           03.10 FORM SUBMISSION
        ============================================= */

        signUpForm.addEventListener(
            "submit",
            async function (event) {

                event.preventDefault();

                event.stopPropagation();

                if (operationInProgress) {
                    return;
                }

                operationInProgress = true;

                clearMessage();

                const button =
                    signUpForm.querySelector(
                        'button[type="submit"]'
                    );

                let registrationSucceeded = false;

                try {

                    /* =================================
                       VALIDATION
                    ================================= */

                    if (button) {

                        button.disabled = true;

                        button.textContent = "Validating...";

                    }

                    validateRegistration();

                    logStep(
                        "Registration inputs passed validation."
                    );


                    /* =================================
                       PREPARE NORMAL ACCOUNT
                    ================================= */

                    const account = {

                        username:
                            signUpUsername.value.trim(),

                        email:
                            signUpEmail.value.trim(),

                        password:
                            signUpPassword.value,

                        isAdmin: false

                    };


                    /* =================================
                       SAVE BOTH GITHUB JSON FILES

                       NORMAL SIGNUP:
                       isAdmin MUST be false.
                    ================================= */

                    if (button) {

                        button.textContent = "Saving Account...";

                    }

                    showMessage(
                        "Connecting to GitHub and saving account..."
                    );

                    const result =
                        await saveAccountFiles(
                            account,
                            "normal"
                        );


                    /* =================================
                       VERIFY SAVE RESULT
                    ================================= */

                    if (
                        !result ||
                        !result.success ||
                        result.isAdmin !== false
                    ) {

                        throw new Error(
                            "Normal account creation was not confirmed. " +
                            "Expected isAdmin to be false."
                        );

                    }


                    /* =================================
                       SUCCESS
                    ================================= */

                    logStep(
                        "Normal account saved and verified."
                    );

                    logStep(
                        "Admin status: false"
                    );

                    logStep(
                        "Account ID: " + result.accountId
                    );

                    showMessage(
                        "SUCCESS! Your account was saved successfully. " +
                        "Returning to sign in...",
                        true
                    );

                    registrationSucceeded = true;


                } catch (error) {

                    debugError(
                        "Account registration failed.",
                        error
                    );

                    if (error.field) {

                        displayValidationError(error);

                    } else {

                        showMessage(
                            "ACCOUNT REGISTRATION ERROR: " +
                            (error.message || "Unknown error.")
                        );

                    }

                } finally {

                    operationInProgress = false;

                    if (button) {

                        button.disabled = false;

                        button.textContent = "Create Account";

                    }

                }


                /* =====================================
                   03.11 SWITCH AFTER SUCCESSFUL SIGNUP

                   This only runs after:
                   - Account save succeeded.
                   - Verification succeeded.
                   - Normal account isAdmin is false.

                   Failed signup never switches pages.
                ===================================== */

                if (registrationSucceeded) {

                    switchSignupPage();

                }

            }
        );


        /* =============================================
           03.12 DEBUG INFORMATION
        ============================================= */

        if (DEBUG_MESSAGES) {

            console.log(
                "[SIGN UP] Normal signup controller loaded."
            );

            console.log(
                "[SIGN UP] Validation enabled."
            );

            console.log(
                "[SIGN UP] GitHub account saving enabled."
            );

            console.log(
                "[SIGN UP] Normal account admin status: false."
            );

            console.log(
                "[SIGN UP] Two-file verification enabled."
            );

            console.log(
                "[SIGN UP] Successful signup page switch imported."
            );

        }

    }
);
