
"use strict";

/* =========================================
   ACCOUNT STATUS AND SIGN-IN

   RESPONSIBILITIES:
   - Maintain signed-in status.
   - Store username and email.
   - Store administrator permissions.
   - Save account information in localStorage.
   - Restore account information after reload.
   - Synchronize the account iframe and portfolio.
   - Synchronize other browser tabs.
   - Notify other scripts when account status changes.

   Does not control account-page buttons.
========================================= */

(function () {

    /* =====================================
       01. CONFIGURATION
    ===================================== */

    const STORAGE_KEY = "portfolioAccountStatus";


    /* =====================================
       02. DEFAULT ACCOUNT
    ===================================== */

    function createDefaultStatus() {

        return {
            isSignedIn: false,
            isadmin: false,
            isanadmin: false,
            username: "",
            email: ""
        };

    }


    /* =====================================
       03. NORMALIZE ACCOUNT DATA
    ===================================== */

    function normalizeAccountData(account) {

        if (
            !account ||
            typeof account !== "object" ||
            Array.isArray(account)
        ) {

            throw new Error(
                "Invalid account information."
            );

        }

        const requestedSignedIn =
            account.isSignedIn === true;

        const username =
            requestedSignedIn
                ? String(account.username || "").trim()
                : "";

        const isSignedIn =
            requestedSignedIn &&
            username.length > 0;

        const isanadmin =
            isSignedIn &&
            account.isanadmin === true;

        const email =
            isSignedIn
                ? String(account.email || "").trim()
                : "";

        return {

            isSignedIn,

            isadmin:
                isanadmin &&
                account.adminModeEnabled === true,

            isanadmin,

            username:
                isSignedIn ? username : "",

            email

        };

    }


    /* =====================================
       04. LOAD SAVED ACCOUNT
    ===================================== */

    function loadAccountStatus() {

        try {

            const saved =
                localStorage.getItem(STORAGE_KEY);

            if (!saved) {
                return createDefaultStatus();
            }

            return normalizeAccountData(
                JSON.parse(saved)
            );

        } catch (error) {

            console.error(
                "[ACCOUNT STATUS] Loading failed:",
                error
            );

            return createDefaultStatus();

        }

    }


    /* =====================================
       05. RESTORE ACCOUNT
    ===================================== */

    const savedStatus = loadAccountStatus();


    /* =====================================
       06. ACCOUNT STATUS OBJECT
    ===================================== */

    const AccountStatus = {

        isSignedIn: savedStatus.isSignedIn,

        isadmin: savedStatus.isadmin,

        isanadmin: savedStatus.isanadmin,

        username: savedStatus.username,

        email: savedStatus.email,


        /* =================================
           SAVE ACCOUNT STATUS
        ================================= */

        save: function () {

            try {

                const normalized =
                    normalizeAccountData({

                        isSignedIn: this.isSignedIn,

                        isanadmin: this.isanadmin,

                        adminModeEnabled: this.isadmin,

                        username: this.username,

                        email: this.email

                    });

                Object.assign(this, normalized);

                localStorage.setItem(
                    STORAGE_KEY,
                    JSON.stringify({

                        ...normalized,

                        adminModeEnabled:
                            normalized.isadmin

                    })
                );

                return true;

            } catch (error) {

                console.error(
                    "[ACCOUNT STATUS] Save failed:",
                    error
                );

                return false;

            }

        },


        /* =================================
           BACKWARD-COMPATIBLE SAVE
        ================================= */

        saveStatus: function () {

            return this.save();

        },


        /* =================================
           NOTIFY OTHER SCRIPTS
        ================================= */

        notifyChange: function () {

            this.save();

            window.dispatchEvent(
                new Event("accountStatusChanged")
            );

        },


        /* =================================
           SET COMPLETE ACCOUNT
        ================================= */

        setAccount: function (
            username,
            isAdmin,
            email
        ) {

            const cleanUsername =
                String(username || "").trim();

            const cleanEmail =
                String(email || "").trim();

            if (!cleanUsername) {

                throw new Error(
                    "A username is required."
                );

            }

            this.username = cleanUsername;

            this.email = cleanEmail;

            this.isSignedIn = true;

            this.isanadmin = isAdmin === true;

            this.isadmin = false;

            this.notifyChange();

            console.log(
                "[ACCOUNT STATUS] Account updated."
            );

            console.log(
                "[ACCOUNT STATUS] Username:",
                this.username
            );

            console.log(
                "[ACCOUNT STATUS] Email:",
                this.email || "Unavailable"
            );

            console.log(
                "[ACCOUNT STATUS] Administrator:",
                this.isanadmin
            );

            return true;

        },


        /* =================================
           SET EMAIL
        ================================= */

        setEmail: function (email) {

            this.email =
                String(email || "").trim();

            this.notifyChange();

        },


        /* =================================
           SET USERNAME
        ================================= */

        setUsername: function (username) {

            this.username =
                String(username || "").trim();

            if (!this.username) {

                this.isSignedIn = false;

                this.isadmin = false;

                this.isanadmin = false;

                this.email = "";

            }

            this.notifyChange();

        },


        /* =================================
           SET ADMIN MODE
        ================================= */

        setAdmin: function (isAdmin) {

            this.isadmin =
                isAdmin === true &&
                this.isSignedIn === true &&
                this.isanadmin === true;

            this.notifyChange();

        },


        /* =================================
           SET ADMINISTRATOR PERMISSION
        ================================= */

        setAdministrator: function (isAdmin) {

            this.isanadmin =
                isAdmin === true &&
                this.isSignedIn === true;

            if (!this.isanadmin) {
                this.isadmin = false;
            }

            this.notifyChange();

        },


        /* =================================
           SET SIGNED-IN STATUS
        ================================= */

        setSignedIn: function (value) {

            const signedIn = value === true;

            if (
                signedIn &&
                !String(this.username || "").trim()
            ) {

                throw new Error(
                    "A username is required."
                );

            }

            this.isSignedIn = signedIn;

            if (!signedIn) {

                this.username = "";

                this.email = "";

                this.isadmin = false;

                this.isanadmin = false;

            }

            this.notifyChange();

        },


        /* =================================
           CLEAR ACCOUNT
        ================================= */

        clear: function () {

            this.isSignedIn = false;

            this.isadmin = false;

            this.isanadmin = false;

            this.username = "";

            this.email = "";

            this.notifyChange();

            console.log(
                "[ACCOUNT STATUS] Account cleared."
            );

        },


        /* =================================
           BACKWARD-COMPATIBLE CLEAR
        ================================= */

        clearAccount: function () {

            this.clear();

        },


        /* =================================
           RESTORE ACCOUNT
        ================================= */

        load: function () {

            const account = loadAccountStatus();

            Object.assign(this, account);

            window.dispatchEvent(
                new Event("accountStatusChanged")
            );

            return account;

        },

        loadStatus: function () {

            return this.load();

        }

    };


    /* =====================================
       07. REGISTER GLOBAL ACCOUNT STATUS
    ===================================== */

    window.AccountStatus = AccountStatus;


    /* =====================================
       08. SIGN-IN HANDLER
    ===================================== */

    function setSignIn(account) {

        try {

            if (
                !account ||
                typeof account !== "object"
            ) {

                throw new Error(
                    "Invalid account information."
                );

            }

            const username =
                String(account.username || "").trim();

            const email =
                String(account.email || "").trim();

            const isAdmin =
                account.isAdmin === true;

            if (!username) {

                throw new Error(
                    "Account username is missing."
                );

            }

            if (!email) {

                console.warn(
                    "[SET SIGN IN] Account email was not supplied."
                );

            }


            /* =================================
               SAVE ACCOUNT INFORMATION
            ================================= */

            AccountStatus.setAccount(
                username,
                isAdmin,
                email
            );


            /* =================================
               SYNCHRONIZE PORTFOLIO PARENT
            ================================= */

            if (window.parent !== window) {

                window.parent.postMessage(

                    {

                        type: "accountSignedIn",

                        account: {

                            username: username,

                            email: email,

                            isAdmin: isAdmin

                        }

                    },

                    window.location.origin

                );

            }


            console.log(
                "[SET SIGN IN] Sign-in successful."
            );

            return true;

        } catch (error) {

            console.error(
                "[SET SIGN IN] FAILED:",
                error
            );

            return false;

        }

    }


    /* =====================================
       09. PORTFOLIO MESSAGE RECEIVER
    ===================================== */

    if (window.parent === window) {

        window.addEventListener(
            "message",
            function (event) {

                if (
                    event.origin !== window.location.origin
                ) {
                    return;
                }

                const accountFrame =
                    document.getElementById("accountFrame");

                if (
                    !accountFrame ||
                    event.source !== accountFrame.contentWindow
                ) {
                    return;
                }

                if (
                    !event.data ||
                    event.data.type !== "accountSignedIn"
                ) {
                    return;
                }

                const account =
                    event.data.account;

                if (
                    !account ||
                    !account.username
                ) {
                    return;
                }

                try {

                    AccountStatus.setAccount(

                        account.username,

                        account.isAdmin === true,

                        account.email || ""

                    );

                    console.log(
                        "[SET SIGN IN] Portfolio synchronized."
                    );

                } catch (error) {

                    console.error(
                        "[SET SIGN IN] Portfolio synchronization failed:",
                        error
                    );

                }

            }
        );

    }


    /* =====================================
       10. CROSS-TAB SYNCHRONIZATION
    ===================================== */

    window.addEventListener(
        "storage",
        function (event) {

            if (event.key !== STORAGE_KEY) {
                return;
            }

            if (event.newValue === null) {

                Object.assign(
                    AccountStatus,
                    createDefaultStatus()
                );

            } else {

                try {

                    const account =
                        normalizeAccountData(
                            JSON.parse(event.newValue)
                        );

                    Object.assign(
                        AccountStatus,
                        account
                    );

                } catch (error) {

                    console.error(
                        "[ACCOUNT STATUS] Synchronization failed:",
                        error
                    );

                    Object.assign(
                        AccountStatus,
                        createDefaultStatus()
                    );

                }

            }

            window.dispatchEvent(
                new Event("accountStatusChanged")
            );

        }
    );


    /* =====================================
       11. PUBLIC SIGN-IN API
    ===================================== */

    window.SetSignIn = {

        setSignIn: setSignIn

    };


    /* =====================================
       12. INITIALIZATION
    ===================================== */

    console.log(
        "[ACCOUNT STATUS] Initialized."
    );

    console.log(
        "[ACCOUNT STATUS] Signed In:",
        AccountStatus.isSignedIn
    );

    console.log(
        "[ACCOUNT STATUS] Username:",
        AccountStatus.username
    );

    console.log(
        "[ACCOUNT STATUS] Email:",
        AccountStatus.email || "Unavailable"
    );

    console.log(
        "[ACCOUNT STATUS] Administrator:",
        AccountStatus.isanadmin
    );

})();
