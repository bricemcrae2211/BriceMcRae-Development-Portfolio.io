
"use strict";

/* =========================================
   ACCOUNT BUTTON CONTROLLER

   RESPONSIBILITIES:
   - Display SIGN IN or SIGN OUT.
   - SIGN OUT clears every account value.
   - SIGN IN opens the existing account overlay.
   - Update automatically after account changes.
   - Support dynamically loaded headers.

   SIGN OUT CLEARS:
   isSignedIn = false
   isadmin = false
   isanadmin = false
   username = ""
   email = ""
========================================= */

(function () {

    /* =====================================
       01. CONFIGURATION
    ===================================== */

    const ACCOUNT_BUTTON_ID = "accountButton";


    /* =====================================
       02. FIND ACCOUNT BUTTON
    ===================================== */

    function getAccountButton() {

        return document.getElementById(
            ACCOUNT_BUTTON_ID
        );

    }


    /* =====================================
       03. UPDATE BUTTON TEXT
    ===================================== */

    function updateAccountButton() {

        const button = getAccountButton();

        if (!button) return;

        const signedIn =
            window.AccountStatus &&
            window.AccountStatus.isSignedIn === true;

        button.textContent =
            signedIn ? "SIGN OUT" : "SIGN IN";

        button.setAttribute(
            "aria-label",
            signedIn ? "Sign out" : "Sign in"
        );

    }


    /* =====================================
       04. SIGN OUT
    ===================================== */

    function signOut() {

        const account = window.AccountStatus;

        if (!account) {

            console.error(
                "[ACCOUNT BUTTON] AccountStatus unavailable."
            );

            return;

        }

        /* CLEAR ALL ACCOUNT VALUES */

        account.isSignedIn = false;

        account.isadmin = false;

        account.isanadmin = false;

        account.username = "";

        account.email = "";


        /* SAVE AND NOTIFY */

        account.notifyChange();


        /* UPDATE BUTTON */

        updateAccountButton();


        /* LOG RESULT */

        console.log(
            "[ACCOUNT BUTTON] SIGNED OUT."
        );

        console.log(
            "[ACCOUNT BUTTON] isSignedIn:",
            account.isSignedIn
        );

        console.log(
            "[ACCOUNT BUTTON] isadmin:",
            account.isadmin
        );

        console.log(
            "[ACCOUNT BUTTON] isanadmin:",
            account.isanadmin
        );

        console.log(
            "[ACCOUNT BUTTON] username:",
            account.username
        );

        console.log(
            "[ACCOUNT BUTTON] email:",
            account.email
        );

    }


    /* =====================================
       05. SIGN IN
    ===================================== */

    function signIn() {

        if (
            typeof window.openAccountOverlay === "function"
        ) {

            window.openAccountOverlay();

            console.log(
                "[ACCOUNT BUTTON] Opening account overlay."
            );

        } else {

            console.error(
                "[ACCOUNT BUTTON] openAccountOverlay() not found."
            );

        }

    }


    /* =====================================
       06. BUTTON CLICK
    ===================================== */

    function handleAccountButtonClick() {

        const account = window.AccountStatus;

        const signedIn =
            account &&
            account.isSignedIn === true;

        if (signedIn) {

            signOut();

        } else {

            signIn();

        }

    }


    /* =====================================
       07. CONNECT BUTTON
    ===================================== */

    function connectAccountButton() {

        const button = getAccountButton();

        if (!button) return;

        button.removeEventListener(
            "click",
            handleAccountButtonClick
        );

        button.addEventListener(
            "click",
            handleAccountButtonClick
        );

        updateAccountButton();

    }


    /* =====================================
       08. ACCOUNT STATUS CHANGED
    ===================================== */

    window.addEventListener(
        "accountStatusChanged",
        function () {

            updateAccountButton();

        }
    );


    /* =====================================
       09. HEADER LOADED
    ===================================== */

    document.addEventListener(
        "portfolioHeaderLoaded",
        function () {

            connectAccountButton();

        }
    );


    /* =====================================
       10. INITIALIZATION
    ===================================== */

    function initialize() {

        connectAccountButton();

    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialize,
            { once: true }
        );

    } else {

        initialize();

    }


    /* =====================================
       11. PUBLIC FUNCTIONS
    ===================================== */

    window.updateAccountButton =
        updateAccountButton;

    window.signOutAccount =
        signOut;


    console.log(
        "[ACCOUNT BUTTON] Controller initialized."
    );

})();
