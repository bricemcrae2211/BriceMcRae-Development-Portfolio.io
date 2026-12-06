
"use strict";

/* =========================================
   PROJECT ADMIN MODE ALERT

   SOURCE:
   Main portfolio window.AccountStatus.

   PURPOSE:
   - Detect admin mode changes immediately.
   - Add the current state to Project Analysis.
   - Prevent duplicate status entries.
========================================= */

(() => {

    let previousAdminMode = null;


    /* =====================================
       READ MAIN PORTFOLIO ADMIN STATUS
    ===================================== */

    function getAdminMode() {

        const account = window.AccountStatus;

        if (!account) {
            return null;
        }

        return (
            account.isSignedIn === true &&
            account.isanadmin === true &&
            account.isadmin === true
        );

    }


    /* =====================================
       UPDATE ADMIN MODE
    ===================================== */

    function updateAdminMode(event) {

        let currentAdminMode = null;

        /*
           Use the dedicated admin event
           when it provides a Boolean value.
        */

        if (
            event &&
            event.type === "adminModeChanged" &&
            event.detail &&
            typeof event.detail.enabled === "boolean"
        ) {

            currentAdminMode =
                event.detail.enabled;

        } else {

            currentAdminMode =
                getAdminMode();

        }

        if (currentAdminMode === null) {
            return;
        }

        if (currentAdminMode === previousAdminMode) {
            return;
        }

        previousAdminMode = currentAdminMode;

        window.DebugMode?.report(
            "PROJECT ADMIN MODE",
            currentAdminMode ? "ON" : "OFF",
            currentAdminMode,
            "project-admin-mode"
        );

    }


    /* =====================================
       LISTEN FOR MAIN PORTFOLIO CHANGES
    ===================================== */

    window.addEventListener(
        "adminModeChanged",
        updateAdminMode
    );

    window.addEventListener(
        "accountStatusChanged",
        updateAdminMode
    );


    /* =====================================
       INITIALIZE

       Read current state without alerting.
    ===================================== */

    previousAdminMode = getAdminMode();

})();
