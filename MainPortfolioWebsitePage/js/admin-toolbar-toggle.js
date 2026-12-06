
"use strict";

(function () {

    /* =====================================================
       CONFIGURATION
    ===================================================== */

    const TOOLBAR_ID = "adminToolbar";
    const STATUS_ID = "adminToolbarStatus";

    const STORAGE_KEY = "portfolioAccountStatus";

    let toolbar = null;
    let toolbarStatus = null;


    /* =====================================================
       GET ACCOUNT STATUS
    ===================================================== */

    function getAccountStatus() {

        if (window.AccountStatus) {
            return window.AccountStatus;
        }

        try {

            return JSON.parse(
                localStorage.getItem(STORAGE_KEY) || "null"
            );

        } catch (error) {

            console.error(
                "[ADMIN TOOLBAR] Could not read account status:",
                error
            );

            return null;

        }

    }


    /* =====================================================
       CHECK ADMIN MODE
    ===================================================== */

    function isAdminModeEnabled() {

        const status = getAccountStatus();

        return Boolean(
            status &&
            status.isSignedIn === true &&
            status.isanadmin === true &&
            status.isadmin === true
        );

    }


    /* =====================================================
       UPDATE TOOLBAR
    ===================================================== */

    function updateToolbar() {

        if (!toolbar) {
            return;
        }

        const adminEnabled = isAdminModeEnabled();


        /* SHOW OR HIDE TOOLBAR */

        toolbar.hidden = !adminEnabled;

        toolbar.style.display = adminEnabled
            ? ""
            : "none";


        /* UPDATE STATUS TEXT */

        if (toolbarStatus) {

            toolbarStatus.textContent = adminEnabled
                ? "ADMIN ACTIVE"
                : "ADMIN INACTIVE";

        }


        /* UPDATE ACCESSIBILITY */

        toolbar.setAttribute(
            "aria-hidden",
            String(!adminEnabled)
        );


        /* STOP TEXT EDITING IF ADMIN MODE IS OFF */

        if (!adminEnabled && window.TextEditMode) {

            window.TextEditMode.setEnabled(false);

        }

    }


    /* =====================================================
       ACCOUNT STATUS EVENTS
    ===================================================== */

    function registerEvents() {

        window.addEventListener(
            "accountStatusChanged",
            updateToolbar
        );

        window.addEventListener(
            "adminModeChanged",
            updateToolbar
        );

        window.addEventListener(
            "storage",
            function (event) {

                if (
                    event.key === STORAGE_KEY ||
                    event.key === null
                ) {

                    updateToolbar();

                }

            }
        );

    }


    /* =====================================================
       INITIALIZE
    ===================================================== */

    function initialize() {

        toolbar = document.getElementById(TOOLBAR_ID);

        toolbarStatus = document.getElementById(STATUS_ID);

        if (!toolbar) {

            console.error(
                "[ADMIN TOOLBAR] #adminToolbar was not found."
            );

            return;

        }

        registerEvents();

        /* CHECK CURRENT ADMIN MODE */

        updateToolbar();


        /* PUBLIC API */

        window.AdminToolbar = {

            update: updateToolbar,

            isVisible: function () {
                return !toolbar.hidden;
            }

        };

        console.log(
            "[ADMIN TOOLBAR] Initialized."
        );

    }


    /* =====================================================
       START
    ===================================================== */

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialize,
            { once: true }
        );

    } else {

        initialize();

    }

})();
