
"use strict";

import {
    OWNER,
    REPOSITORY,
    BRANCH,
    ACCOUNT_PATH
} from "./signup-config.js";

import {
    requestGitHubToken
} from "./SIgn-Up/signup-token-retriever.js";

import {
    decryptPassword,
    isEncryptedPassword
} from "./password-vault.js";


(function () {

    /* =========================================
       01. CONFIGURATION
    ========================================= */

    const PORTFOLIO_PAGE = "../portfolio/portfolio.html";

    const DEFAULT_PROFILE_PICTURE =
        "images/default-profile.png";

    const ACCOUNT_FILE_URL =
        `https://raw.githubusercontent.com/${OWNER}/${REPOSITORY}/${BRANCH}/${ACCOUNT_PATH
            .replace(/^\/+/, "")
            .split("/")
            .map(encodeURIComponent)
            .join("/")}`;


    /* =========================================
       02. INITIALIZATION
    ========================================= */

    function initialize() {

        const elements = {

            picture:
                document.getElementById("accountProfilePicture"),

            username:
                document.getElementById("accountUsername"),

            email:
                document.getElementById("accountEmail"),

            status:
                document.getElementById("accountStatus"),

            usernameInfo:
                document.getElementById("usernameInformation"),

            emailInfo:
                document.getElementById("emailInformation"),

            adminInfo:
                document.getElementById("adminInformation"),

            adminModeInfo:
                document.getElementById("adminModeInformation"),

            statusInfo:
                document.getElementById("statusInformation"),

            password:
                document.getElementById("accountPassword"),

            passwordButton:
                document.getElementById("togglePasswordButton"),

            editButton:
                document.getElementById("editAccountButton"),

            signOutButton:
                document.getElementById("signOutButton")

        };


        /* =====================================
           03. CHECK REQUIRED ELEMENTS
        ===================================== */

        const requiredElements = [
            "username",
            "email",
            "status",
            "usernameInfo",
            "emailInfo",
            "adminInfo",
            "adminModeInfo",
            "statusInfo",
            "password",
            "passwordButton",
            "editButton",
            "signOutButton"
        ];

        for (const name of requiredElements) {

            if (!elements[name]) {

                console.error(
                    "[MY ACCOUNT] Missing HTML element:",
                    name
                );

                return;

            }

        }


        /* =====================================
           04. CHECK ACCOUNT STATUS
        ===================================== */

        if (!window.AccountStatus) {

            console.error(
                "[MY ACCOUNT] AccountStatus was not loaded."
            );

            elements.username.textContent =
                "Account system unavailable";

            elements.status.textContent =
                "Error";

            return;

        }


        /* =====================================
           05. PASSWORD DISPLAY STATE
        ===================================== */

        let passwordVisible = false;

        let passwordLoading = false;


        function hidePassword() {

            passwordVisible = false;

            elements.password.textContent =
                "Password hidden";

            elements.passwordButton.textContent =
                "Show Password";

        }


        /* =====================================
           06. UPDATE ACCOUNT INFORMATION
        ===================================== */

        function updateAccount() {

            const account = window.AccountStatus;

            hidePassword();

            if (!account.isSignedIn) {

                elements.username.textContent =
                    "Not signed in";

                elements.email.textContent =
                    "Unavailable";

                elements.status.textContent =
                    "Signed Out";

                elements.usernameInfo.textContent =
                    "Not signed in";

                elements.emailInfo.textContent =
                    "Unavailable";

                elements.adminInfo.textContent =
                    "No";

                elements.adminModeInfo.textContent =
                    "Disabled";

                elements.statusInfo.textContent =
                    "Signed Out";

                elements.password.textContent =
                    "Sign in to view your password";

                elements.passwordButton.disabled = true;

                return;

            }

            elements.passwordButton.disabled = false;

            const username =
                account.username || "Unknown";

            const email =
                account.email || "Unavailable";

            const isAdministrator =
                account.isanadmin === true;

            const adminMode =
                account.isadmin === true;


            /* ---------------------------------
               PROFILE INFORMATION
            --------------------------------- */

            elements.username.textContent =
                username;

            elements.email.textContent =
                email;

            elements.status.textContent =
                "Signed In";


            /* ---------------------------------
               ACCOUNT INFORMATION
            --------------------------------- */

            elements.usernameInfo.textContent =
                username;

            elements.emailInfo.textContent =
                email;

            elements.adminInfo.textContent =
                isAdministrator ? "Yes" : "No";

            elements.adminModeInfo.textContent =
                adminMode ? "Enabled" : "Disabled";

            elements.statusInfo.textContent =
                "Signed In";

        }


        /* =====================================
           07. LOAD ENCRYPTED PASSWORD
        ===================================== */

        async function retrieveAccountPassword() {

            if (passwordLoading) {

                throw new Error(
                    "Password retrieval is already in progress."
                );

            }

            const accountStatus =
                window.AccountStatus;

            if (!accountStatus.isSignedIn) {

                throw new Error(
                    "You must be signed in to view your password."
                );

            }

            if (
                !accountStatus.username &&
                !accountStatus.email
            ) {

                throw new Error(
                    "Account username and email are unavailable."
                );

            }

            passwordLoading = true;

            elements.passwordButton.disabled = true;

            elements.passwordButton.textContent =
                "Loading...";

            try {

                /* ---------------------------------
                   LOAD GITHUB ACCOUNT FILE
                --------------------------------- */

                console.log(
                    "[MY ACCOUNT] Loading account file."
                );

                const response = await fetch(
                    `${ACCOUNT_FILE_URL}?t=${Date.now()}`,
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
                        `Could not load account information. HTTP ${response.status}.`
                    );

                }

                const data = await response.json();

                if (
                    !data ||
                    !Array.isArray(data.accounts)
                ) {

                    throw new Error(
                        "The account file does not contain a valid accounts array."
                    );

                }


                /* ---------------------------------
                   FIND CURRENT ACCOUNT
                --------------------------------- */

                const username =
                    String(accountStatus.username || "")
                        .trim()
                        .toLowerCase();

                const email =
                    String(accountStatus.email || "")
                        .trim()
                        .toLowerCase();

                const account = data.accounts.find(item => {

                    if (
                        !item ||
                        typeof item !== "object"
                    ) {
                        return false;
                    }

                    const storedUsername =
                        String(item.username || "")
                            .trim()
                            .toLowerCase();

                    const storedEmail =
                        String(item.email || "")
                            .trim()
                            .toLowerCase();

                    return (
                        (username && storedUsername === username) ||
                        (email && storedEmail === email)
                    );

                });

                if (!account) {

                    throw new Error(
                        "Your account could not be found in the GitHub account file."
                    );

                }


                /* ---------------------------------
                   CHECK ENCRYPTED PASSWORD
                --------------------------------- */

                if (
                    typeof account.password !== "string" ||
                    !isEncryptedPassword(account.password)
                ) {

                    throw new Error(
                        "Your account does not contain a valid encrypted password."
                    );

                }


                /* ---------------------------------
                   RETRIEVE GITHUB TOKEN
                --------------------------------- */

                console.log(
                    "[MY ACCOUNT] Requesting GitHub token."
                );

                const githubToken =
                    await requestGitHubToken();

                if (
                    typeof githubToken !== "string" ||
                    !githubToken.trim()
                ) {

                    throw new Error(
                        "The GitHub token could not be retrieved."
                    );

                }

                console.log(
                    "[MY ACCOUNT] GitHub token retrieved successfully."
                );


                /* ---------------------------------
                   DECRYPT ACCOUNT PASSWORD
                --------------------------------- */

                const decryptedPassword =
                    await decryptPassword(
                        account.password,
                        githubToken
                    );

                if (
                    typeof decryptedPassword !== "string"
                ) {

                    throw new Error(
                        "Password decryption returned an invalid result."
                    );

                }

                return decryptedPassword;

            } finally {

                passwordLoading = false;

                elements.passwordButton.disabled =
                    !window.AccountStatus.isSignedIn;

                elements.passwordButton.textContent =
                    passwordVisible
                        ? "Hide Password"
                        : "Show Password";

            }

        }


        /* =====================================
           08. SHOW / HIDE PASSWORD
        ===================================== */

        elements.passwordButton.addEventListener(
            "click",
            async function () {

                if (passwordLoading) {
                    return;
                }

                if (passwordVisible) {

                    hidePassword();

                    return;

                }

                try {

                    elements.password.textContent =
                        "Retrieving password...";

                    const password =
                        await retrieveAccountPassword();

                    passwordVisible = true;

                    elements.password.textContent =
                        password;

                    elements.passwordButton.textContent =
                        "Hide Password";

                } catch (error) {

                    console.error(
                        "[MY ACCOUNT] Password retrieval failed:",
                        error
                    );

                    elements.password.textContent =
                        error.message ||
                        "Unable to retrieve password.";

                    passwordVisible = false;

                    elements.passwordButton.textContent =
                        "Show Password";

                }

            }
        );


        /* =====================================
           09. PROFILE PICTURE
        ===================================== */

        if (elements.picture) {

            elements.picture.addEventListener(
                "error",
                function () {

                    elements.picture.src =
                        DEFAULT_PROFILE_PICTURE;

                }
            );

        }


        /* =====================================
           10. ACCOUNT STATUS CHANGES
        ===================================== */

        window.addEventListener(
            "accountStatusChanged",
            updateAccount
        );


        /* =====================================
           11. EDIT ACCOUNT
        ===================================== */

        elements.editButton.addEventListener(
            "click",
            function () {

                console.log(
                    "[MY ACCOUNT] Account editing is not connected."
                );

                alert(
                    "Account editing has not been configured yet."
                );

            }
        );


        /* =====================================
           12. SIGN OUT
        ===================================== */

        elements.signOutButton.addEventListener(
            "click",
            function () {

                const account =
                    window.AccountStatus;

                if (!account.isSignedIn) {

                    alert(
                        "You are already signed out."
                    );

                    return;

                }

                const confirmed = window.confirm(
                    "Are you sure you want to sign out?"
                );

                if (!confirmed) {
                    return;
                }

                hidePassword();

                account.clearAccount();

                window.location.href =
                    PORTFOLIO_PAGE;

            }
        );


        /* =====================================
           13. INITIAL ACCOUNT UPDATE
        ===================================== */

        updateAccount();

        console.log(
            "[MY ACCOUNT] Initialized successfully."
        );

    }


    /* =========================================
       14. DOCUMENT READY
    ========================================= */

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialize
        );

    } else {

        initialize();

    }

})();
