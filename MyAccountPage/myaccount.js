
"use strict";

import {
    OWNER,
    REPOSITORY,
    BRANCH,
    ACCOUNT_PATH
} from "../js/account/account/signup-config.js";

import {
    requestGitHubToken
} from "../js/account/account/signup-token-retriever.js";

import {
    decryptPassword,
    isEncryptedPassword
} from "../js/account/account/password-vault.js";


(function () {

    /* =========================================
       01. CONFIGURATION
    ========================================= */

    const PORTFOLIO_PAGE = "../portfolio/portfolio.html";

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

        let emailLoading = false;


        function hidePassword() {

            passwordVisible = false;

            elements.password.textContent =
                "Password hidden";

            elements.passwordButton.textContent =
                "Show Password";

        }


        /* =====================================
           06. LOAD EMAIL FROM GITHUB ACCOUNT FILE
        ===================================== */

        async function retrieveAccountEmail() {

            if (emailLoading) {
                return;
            }

            const accountStatus =
                window.AccountStatus;

            if (
                !accountStatus ||
                !accountStatus.isSignedIn ||
                accountStatus.email
            ) {
                return;
            }

            const requestedUsername =
                String(accountStatus.username || "")
                    .trim()
                    .toLowerCase();

            if (!requestedUsername) {

                console.error(
                    "[MY ACCOUNT] Cannot retrieve email without a username."
                );

                return;

            }

            emailLoading = true;

            try {

                console.log(
                    "[MY ACCOUNT] Retrieving email from GitHub account file."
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
                   FIND ACCOUNT USING USERNAME
                --------------------------------- */

                const githubAccount =
                    data.accounts.find(item => {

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

                        return (
                            storedUsername === requestedUsername
                        );

                    });

                if (!githubAccount) {

                    throw new Error(
                        "Your account could not be found in the GitHub account file."
                    );

                }


                /* ---------------------------------
                   GET EMAIL
                --------------------------------- */

                const email =
                    String(githubAccount.email || "").trim();

                if (!email) {

                    throw new Error(
                        "Your GitHub account record does not contain an email address."
                    );

                }


                /* ---------------------------------
                   VERIFY ACCOUNT HAS NOT CHANGED
                --------------------------------- */

                const currentAccount =
                    window.AccountStatus;

                const currentUsername =
                    String(currentAccount.username || "")
                        .trim()
                        .toLowerCase();

                if (
                    !currentAccount.isSignedIn ||
                    currentUsername !== requestedUsername
                ) {

                    return;

                }


                /* ---------------------------------
                   SAVE EMAIL TO ACCOUNT STATUS
                --------------------------------- */

                if (typeof currentAccount.setEmail === "function") {

                    currentAccount.setEmail(email);

                } else {

                    currentAccount.email = email;

                    if (typeof currentAccount.save === "function") {
                        currentAccount.save();
                    }

                    window.dispatchEvent(
                        new Event("accountStatusChanged")
                    );

                }

                console.log(
                    "[MY ACCOUNT] Email retrieved successfully."
                );

            } catch (error) {

                console.error(
                    "[MY ACCOUNT] Email retrieval failed:",
                    error
                );

            } finally {

                emailLoading = false;

                updateEmailDisplay();

            }

        }


        /* =====================================
           07. UPDATE EMAIL DISPLAY
        ===================================== */

        function updateEmailDisplay() {

            const account =
                window.AccountStatus;

            if (!account || !account.isSignedIn) {

                elements.email.textContent =
                    "Unavailable";

                elements.emailInfo.textContent =
                    "Unavailable";

                return;

            }

            const email =
                String(account.email || "").trim();

            const displayEmail =
                email || "Loading email...";

            elements.email.textContent =
                displayEmail;

            elements.emailInfo.textContent =
                displayEmail;

        }


        /* =====================================
           08. UPDATE ACCOUNT INFORMATION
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

            const isAdministrator =
                account.isanadmin === true;

            const adminMode =
                account.isadmin === true;


            /* ---------------------------------
               PROFILE INFORMATION
            --------------------------------- */

            elements.username.textContent =
                username;

            elements.status.textContent =
                "Signed In";


            /* ---------------------------------
               ACCOUNT INFORMATION
            --------------------------------- */

            elements.usernameInfo.textContent =
                username;

            elements.adminInfo.textContent =
                isAdministrator ? "Yes" : "No";

            elements.adminModeInfo.textContent =
                adminMode ? "Enabled" : "Disabled";

            elements.statusInfo.textContent =
                "Signed In";


            /* ---------------------------------
               EMAIL INFORMATION
            --------------------------------- */

            updateEmailDisplay();

            if (!account.email) {

                retrieveAccountEmail();

            }

        }


        /* =====================================
           09. LOAD ENCRYPTED PASSWORD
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
           10. SHOW / HIDE PASSWORD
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
           11. ACCOUNT STATUS CHANGES
        ===================================== */

        window.addEventListener(
            "accountStatusChanged",
            updateAccount
        );


        /* =====================================
           12. EDIT ACCOUNT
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
           13. SIGN OUT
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
           14. INITIAL ACCOUNT UPDATE
        ===================================== */

        updateAccount();

        console.log(
            "[MY ACCOUNT] Initialized successfully."
        );

    }


    /* =========================================
       15. DOCUMENT READY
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
