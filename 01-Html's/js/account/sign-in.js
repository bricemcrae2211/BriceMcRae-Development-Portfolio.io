
"use strict";

import {
    OWNER,
    REPOSITORY,
    BRANCH,
    ACCOUNT_PATH
} from "./signup-config.js";

import {
    requestGitHubToken
} from "./signup-token-retriever.js";

import {
    decryptPassword,
    isEncryptedPassword
} from "./password-vault.js";


/* =====================================================
   01. DEBUG SETTINGS
===================================================== */

const DEBUG_MESSAGES = true;


/* =====================================================
   02. ACCOUNT FILE URL
===================================================== */

const ACCOUNT_FILE_URL =
    `https://raw.githubusercontent.com/${OWNER}/${REPOSITORY}/${BRANCH}/${ACCOUNT_PATH
        .replace(/^\/+/, "")
        .split("/")
        .map(encodeURIComponent)
        .join("/")}`;


/* =====================================================
   03. DEBUG
===================================================== */

function log(...messages) {

    if (DEBUG_MESSAGES) {
        console.log("[SIGN IN]", ...messages);
    }

}


/* =====================================================
   04. LOAD ACCOUNT FILE
===================================================== */

async function loadAccounts() {

    const requestURL =
        `${ACCOUNT_FILE_URL}?t=${Date.now()}`;

    log("Loading account file:", requestURL);

    const response = await fetch(
        requestURL,
        {
            method: "GET",

            cache: "no-store",

            headers: {
                "Accept": "application/json"
            }
        }
    );

    if (!response.ok) {

        throw new Error(
            `Could not load account file. HTTP ${response.status}.`
        );

    }

    const data = await response.json();

    if (
        !data ||
        !Array.isArray(data.accounts)
    ) {

        throw new Error(
            "Account JSON must contain an accounts array."
        );

    }

    log(
        "Account file loaded successfully.",
        "Number of accounts:",
        data.accounts.length
    );

    return data.accounts;

}


/* =====================================================
   05. FIND ACCOUNT
===================================================== */

function findAccount(accounts, enteredIdentifier) {

    const identifier =
        enteredIdentifier.trim().toLowerCase();

    return accounts.find(account => {

        if (
            !account ||
            typeof account !== "object"
        ) {

            return false;

        }

        const username =
            typeof account.username === "string"
                ? account.username.trim().toLowerCase()
                : "";

        const email =
            typeof account.email === "string"
                ? account.email.trim().toLowerCase()
                : "";

        return (
            username === identifier ||
            email === identifier
        );

    });

}


/* =====================================================
   06. VERIFY ENCRYPTED ACCOUNT PASSWORD

   This uses the same password-vault.js module
   used during signup.

   It:
   1. Checks the encrypted password format.
   2. Retrieves the GitHub token.
   3. Decrypts the stored password.
   4. Compares it with the entered password.

   It does NOT calculate or compare password hashes.
===================================================== */

async function verifyAccountPassword(
    enteredPassword,
    storedPassword
) {

    if (
        typeof enteredPassword !== "string" ||
        typeof storedPassword !== "string" ||
        storedPassword.length === 0
    ) {

        return false;

    }


    /* ---------------------------------------------
       CHECK ENCRYPTED PASSWORD FORMAT
    --------------------------------------------- */

    if (!isEncryptedPassword(storedPassword)) {

        log(
            "Stored password is not in the expected encrypted format."
        );

        return false;

    }


    /* ---------------------------------------------
       RETRIEVE GITHUB TOKEN
    --------------------------------------------- */

    log(
        "Requesting GitHub token for password decryption."
    );

    const githubToken =
        await requestGitHubToken();

    if (
        typeof githubToken !== "string" ||
        githubToken.length === 0
    ) {

        throw new Error(
            "Could not retrieve the GitHub token required for password verification."
        );

    }


    /* ---------------------------------------------
       DECRYPT STORED PASSWORD
    --------------------------------------------- */

    let decryptedPassword;

    try {

        decryptedPassword =
            await decryptPassword(
                storedPassword,
                githubToken
            );

    } catch (error) {

        console.error(
            "[SIGN IN] Password decryption failed:",
            error
        );

        throw new Error(
            "Unable to decrypt the stored password. Check the encryption settings and GitHub token."
        );

    }


    /* ---------------------------------------------
       COMPARE PASSWORDS
    --------------------------------------------- */

    if (typeof decryptedPassword !== "string") {

        return false;

    }

    const passwordMatches =
        decryptedPassword === enteredPassword;


    /* ---------------------------------------------
       DEBUG WITHOUT EXPOSING PASSWORDS
    --------------------------------------------- */

    log(
        "Encrypted password format:",
        "Valid"
    );

    log(
        "Password decryption:",
        "Successful"
    );

    log(
        "Password verification:",
        passwordMatches
    );


    return passwordMatches;

}


/* =====================================================
   07. DOCUMENT INITIALIZATION
===================================================== */

document.addEventListener(
    "DOMContentLoaded",
    () => {

        const signInForm =
            document.getElementById("signInForm");

        const signInButton =
            document.querySelector(".account-button");

        const emailInput =
            document.getElementById("signInEmail");

        const passwordInput =
            document.getElementById("signInPassword");


        /* ---------------------------------------------
           CHECK REQUIRED ELEMENTS
        --------------------------------------------- */

        if (
            !signInForm ||
            !signInButton ||
            !emailInput ||
            !passwordInput
        ) {

            console.error(
                "[SIGN IN] Required HTML elements were not found.",
                {
                    signInForm: !!signInForm,
                    signInButton: !!signInButton,
                    emailInput: !!emailInput,
                    passwordInput: !!passwordInput
                }
            );

            return;

        }


        /* =====================================================
           08. MESSAGE DISPLAY
        ===================================================== */

        function showMessage(
            message,
            isError = true
        ) {

            let messageElement =
                document.getElementById("signInMessage");

            if (!messageElement) {

                messageElement =
                    document.createElement("div");

                messageElement.id = "signInMessage";

                signInForm.appendChild(
                    messageElement
                );

            }

            messageElement.textContent = message;

            messageElement.style.display = "block";

            messageElement.style.color =
                isError
                    ? "#ff5555"
                    : "#55dd88";

        }


        /* =====================================================
           09. SIGN-IN PROCESS
        ===================================================== */

        let signInInProgress = false;

        async function signIn() {

            if (signInInProgress) {
                return;
            }

            const enteredIdentifier =
                emailInput.value.trim();

            /*
             * IMPORTANT:
             * Do not trim the password.
             * Spaces can be legitimate password characters.
             */

            const enteredPassword =
                passwordInput.value;

            if (
                !enteredIdentifier ||
                !enteredPassword
            ) {

                showMessage(
                    "Please enter your username/email and password."
                );

                return;

            }


            signInInProgress = true;

            const originalButtonText =
                signInButton.textContent;

            signInButton.disabled = true;

            signInButton.textContent =
                "Signing In...";


            try {

                /* -----------------------------------------
                   LOAD ACCOUNTS
                ----------------------------------------- */

                const accounts =
                    await loadAccounts();


                /* -----------------------------------------
                   FIND ACCOUNT
                ----------------------------------------- */

                const account =
                    findAccount(
                        accounts,
                        enteredIdentifier
                    );

                if (!account) {

                    log(
                        "No matching username or email was found."
                    );

                    showMessage(
                        "Incorrect username/email or password."
                    );

                    return;

                }

                log(
                    "Matching account found:",
                    account.username
                );


                /* -----------------------------------------
                   CHECK STORED ENCRYPTED PASSWORD
                ----------------------------------------- */

                if (
                    typeof account.password !== "string" ||
                    account.password.length === 0
                ) {

                    showMessage(
                        "This account does not contain a valid password record."
                    );

                    return;

                }


                /* -----------------------------------------
                   VERIFY ENCRYPTED PASSWORD
                ----------------------------------------- */

                let passwordMatches = false;

                try {

                    passwordMatches =
                        await verifyAccountPassword(
                            enteredPassword,
                            account.password
                        );

                } catch (error) {

                    console.error(
                        "[SIGN IN] Password verification failed:",
                        error
                    );

                    showMessage(
                        error.message ||
                        "Password verification could not be completed."
                    );

                    return;

                }


                if (!passwordMatches) {

                    log(
                        "The entered password does not match the decrypted account password."
                    );

                    showMessage(
                        "Incorrect username/email or password."
                    );

                    return;

                }


                /* -----------------------------------------
                   CHECK SIGN-IN API

                   The sign-in controller does not inspect
                   or modify AccountStatus directly.

                   SetSignIn handles that responsibility.
                ----------------------------------------- */

                if (
                    !window.SetSignIn ||
                    typeof window.SetSignIn.setSignIn !== "function"
                ) {

                    throw new Error(
                        "The SetSignIn API is not loaded. Check that the account status script publishes window.SetSignIn before sign-in."
                    );

                }


                /* -----------------------------------------
                   SWITCH ACCOUNT TO SIGNED IN
                ----------------------------------------- */

                const signInSucceeded =
                    window.SetSignIn.setSignIn({

                        username: account.username,

                        email: account.email,

                        isAdmin: account.isAdmin === true

                    });


                if (signInSucceeded !== true) {

                    throw new Error(
                        "The password was verified, but the sign-in system could not complete the sign-in."
                    );

                }


                /* -----------------------------------------
                   SUCCESS
                ----------------------------------------- */

                log(
                    "Successful sign-in:",
                    account.username
                );

                showMessage(
                    account.isAdmin === true
                        ? "Administrator sign-in successful."
                        : "Sign-in successful.",
                    false
                );

                passwordInput.value = "";


            } catch (error) {

                console.error(
                    "[SIGN IN] Error:",
                    error
                );

                showMessage(
                    error.message ||
                    "An unexpected sign-in error occurred."
                );

            } finally {

                signInInProgress = false;

                signInButton.disabled = false;

                signInButton.textContent =
                    originalButtonText;

            }

        }


        /* =====================================================
           10. FORM SUBMISSION
        ===================================================== */

        signInForm.addEventListener(
            "submit",
            event => {

                event.preventDefault();

                signIn();

            }
        );


        /* =====================================================
           11. NON-SUBMIT BUTTON SUPPORT
        ===================================================== */

        if (
            signInButton.type !== "submit"
        ) {

            signInButton.addEventListener(
                "click",
                event => {

                    event.preventDefault();

                    signIn();

                }
            );

        }


        /* =====================================================
           12. INITIALIZED
        ===================================================== */

        log(
            "Sign-in controller initialized."
        );

    }
);
