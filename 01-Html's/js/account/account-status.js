
"use strict";

/* =========================================
   ACCOUNT STATUS

   RESPONSIBILITIES:
   - Store signed-in status.
   - Store administrator status.
   - Store account username.
   - Save account status in localStorage.
   - Restore account status after page reload.
   - Synchronize account status between pages.
   - Notify other scripts when status changes.
 
   Does not control buttons.
========================================= */

(function () {

    if (window.AccountStatus) {
        return;
    }

    /* =====================================
       CONFIGURATION
    ===================================== */

    const STORAGE_KEY = "portfolioAccountStatus";

    function normalizeAccountData(accountData) {

        if (
            !accountData ||
            typeof accountData !== "object" ||
            Array.isArray(accountData)
        ) {
            throw new Error("Invalid saved account data.");
        }

        const username =
            accountData.isSignedIn === true
                ? String(accountData.username || "").trim()
                : "";

        const isSignedIn =
            username.length > 0;

        const isanadmin =
            isSignedIn &&
            accountData.isanadmin === true;

        return {
            isSignedIn,
            isanadmin,
            isadmin:
                isanadmin &&
                accountData.adminModeEnabled === true,
            username: isSignedIn ? username : ""
        };

    }


    /* =====================================
       ACCOUNT STATUS
    ===================================== */

    const AccountStatus = {

        /* =====================================
           ACCOUNT INFORMATION
        ===================================== */

        isSignedIn: false,

        isadmin: false,

        isanadmin: false,

        username: "",


        /* =====================================
           SAVE ACCOUNT STATUS
        ===================================== */

        saveStatus() {

            try {

                const normalizedStatus =
                    normalizeAccountData({
                        isSignedIn: this.isSignedIn,
                        isanadmin: this.isanadmin,
                        adminModeEnabled: this.isadmin,
                        username: this.username
                    });

                Object.assign(this, normalizedStatus);

                localStorage.setItem(
                    STORAGE_KEY,
                    JSON.stringify({
                        ...normalizedStatus,
                        adminModeEnabled: normalizedStatus.isadmin
                    })
                );

                console.log(
                    "[ACCOUNT STATUS] Status saved."
                );

                return true;

            } catch (error) {

                console.error(
                    "[ACCOUNT STATUS] Failed to save status.",
                    error
                );

                return false;

            }

        },


        /* =====================================
           LOAD ACCOUNT STATUS
        ===================================== */

        loadStatus() {

            try {

                const storedData =
                    localStorage.getItem(STORAGE_KEY);

                if (!storedData) {

                    console.log(
                        "[ACCOUNT STATUS] No saved account found."
                    );

                    return;

                }

                const accountData = normalizeAccountData(
                    JSON.parse(storedData)
                );

                Object.assign(this, accountData);

                console.log(
                    "[ACCOUNT STATUS] Saved status restored."
                );

                console.log(
                    "[ACCOUNT STATUS] Signed in:",
                    this.isSignedIn
                );

                console.log(
                    "[ACCOUNT STATUS] Username:",
                    this.username
                );

                console.log(
                    "[ACCOUNT STATUS] Administrator:",
                    this.isadmin
                );

            } catch (error) {

                console.error(
                    "[ACCOUNT STATUS] Failed to load saved status.",
                    error
                );

                this.isSignedIn = false;

                this.isadmin = false;

                this.isanadmin = false;

                this.username = "";

                try {

                    localStorage.removeItem(STORAGE_KEY);

                } catch (storageError) {

                    console.error(storageError);

                }

            }

        },


        /* =====================================
           SET SIGNED-IN STATUS
        ===================================== */

        setSignedIn(value) {

            const signedIn = value === true;

            if (
                signedIn &&
                !String(this.username || "").trim()
            ) {
                throw new Error(
                    "A username is required before signing in."
                );
            }

            this.isSignedIn = signedIn;

            if (!this.isSignedIn) {

                this.isadmin = false;

                this.isanadmin = false;

                this.username = "";

            }

            this.notifyChange();

        },


        /* =====================================
           SET ADMIN STATUS
        ===================================== */

        setAdmin(value) {

            this.isadmin =
                value === true &&
                this.isSignedIn === true &&
                this.isanadmin === true;

            this.notifyChange();

        },


        /* =====================================
           SET ADMINISTRATOR STATUS
        ===================================== */

        setAdministrator(value) {

            this.isanadmin =
                value === true &&
                this.isSignedIn === true;

            if (!this.isanadmin) {
                this.isadmin = false;
            }

            this.notifyChange();

        },


        /* =====================================
           SET USERNAME
        ===================================== */

        setUsername(value) {

            this.username =
                String(value || "").trim();

            if (!this.username) {
                this.isSignedIn = false;
                this.isadmin = false;
                this.isanadmin = false;
            }

            this.notifyChange();

        },


        /* =====================================
           SET COMPLETE ACCOUNT
        ===================================== */

        setAccount(username, isAdmin) {

            this.username =
                String(username || "").trim();

            if (!this.username) {
                throw new Error("A username is required.");
            }

            this.isSignedIn = true;
            this.isadmin = false;
            this.isanadmin = isAdmin === true;

            this.notifyChange();

            console.log(
                "[ACCOUNT STATUS] Account updated."
            );

            console.log(
                "[ACCOUNT STATUS] Username:",
                this.username
            );

            console.log(
                "[ACCOUNT STATUS] Signed in:",
                this.isSignedIn
            );

            console.log(
                "[ACCOUNT STATUS] Administrator:",
                this.isadmin
            );

        },


        /* =====================================
           CLEAR ACCOUNT
        ===================================== */

        clearAccount() {

            this.isSignedIn = false;

            this.isadmin = false;

            this.isanadmin = false;

            this.username = "";

            this.notifyChange();

            console.log(
                "[ACCOUNT STATUS] Account cleared."
            );

        },


        /* =====================================
           NOTIFY OTHER SCRIPTS
        ===================================== */

        notifyChange() {

            this.saveStatus();

            window.dispatchEvent(
                new Event("accountStatusChanged")
            );

        }

    };


    /* =====================================
       RESTORE SAVED ACCOUNT
    ===================================== */

    AccountStatus.loadStatus();


    /* =====================================
       SYNCHRONIZE OTHER PAGES

       Allows the account iframe and portfolio
       page to share account status.
    ===================================== */

    window.addEventListener(
        "storage",
        function (event) {

            if (event.key !== STORAGE_KEY) {
                return;
            }

            if (!event.newValue) {

                AccountStatus.isSignedIn = false;

                AccountStatus.isadmin = false;

                AccountStatus.isanadmin = false;

                AccountStatus.username = "";

            } else {

                try {

                    Object.assign(
                        AccountStatus,
                        normalizeAccountData(
                            JSON.parse(event.newValue)
                        )
                    );

                } catch (error) {

                    console.error(
                        "[ACCOUNT STATUS] Synchronization failed.",
                        error
                    );

                    AccountStatus.isSignedIn = false;
                    AccountStatus.isadmin = false;
                    AccountStatus.isanadmin = false;
                    AccountStatus.username = "";

                }

            }

            window.dispatchEvent(
                new Event("accountStatusChanged")
            );

            console.log(
                "[ACCOUNT STATUS] Synchronized from another page."
            );

        }
    );


    /* =====================================
       REGISTER GLOBAL ACCOUNT STATUS
    ===================================== */

    window.AccountStatus = AccountStatus;


    /* =====================================
       INITIALIZATION
    ===================================== */

    console.log(
        "[ACCOUNT STATUS] Initialized."
    );

    console.log(
        "[ACCOUNT STATUS] Signed in:",
        AccountStatus.isSignedIn
    );

})();
