
"use strict";

/* =========================================================
   PROJECT DEBUG BUTTON

   PURPOSE:
   01. Detect administrator access.
   02. Automatically enable Below Cards Debug when Admin Mode
       is ON.
   03. Automatically disable it when Admin Mode is OFF.
   04. Allow the administrator to toggle information manually.
   05. Notify project-debug.js when visibility changes.

   ADMIN REQUIREMENTS:
   isSignedIn === true
   isanadmin === true
   isadmin === true
========================================================= */

(() => {

    const BUTTON_ID = "toggleAllProjectDebug";
    const SECTION_ID = "projectsSection";

    /* =====================================================
       ADMINISTRATOR CHECK
    ===================================================== */

    function isAdminActive() {

        const account = window.AccountStatus;

        return (
            account?.isSignedIn === true &&
            account?.isanadmin === true &&
            account?.isadmin === true
        );

    }


    /* =====================================================
       UPDATE PROJECT SECTION
    ===================================================== */

    function updateProjectSection() {

        const section =
            document.getElementById(SECTION_ID);

        if (!section) return;

        section.dataset.projectData =
            window.projectDebugAllEnabled === true
                ? "on"
                : "off";

    }


    /* =====================================================
       UPDATE BUTTON
    ===================================================== */

    function updateButton() {

        const button =
            document.getElementById(BUTTON_ID);

        if (!button) {

            console.error(
                "[PROJECT DEBUG BUTTON] BUTTON NOT FOUND:",
                BUTTON_ID
            );

            return;

        }

        const administratorActive =
            isAdminActive();

        const enabled =
            administratorActive &&
            window.projectDebugAllEnabled === true;

        button.hidden = !administratorActive;
        button.disabled = !administratorActive;

        button.textContent =
            "Below Cards Debug: " +
            (enabled ? "On" : "Off");

        button.setAttribute(
            "aria-pressed",
            String(enabled)
        );

        button.setAttribute(
            "aria-label",
            enabled
                ? "Turn Below Cards Debug off"
                : "Turn Below Cards Debug on"
        );

    }


    /* =====================================================
       NOTIFY INFORMATION LOADER
    ===================================================== */

    function notifyDebugInformation() {

        window.dispatchEvent(
            new CustomEvent(
                "projectDebugAllStatusChanged",
                {
                    detail: {
                        enabled:
                            window.projectDebugAllEnabled === true,
                        administratorActive:
                            isAdminActive()
                    }
                }
            )
        );

    }


    /* =====================================================
       SET DEBUG VISIBILITY
    ===================================================== */

    function setDebugEnabled(enabled, source) {

        const administratorActive =
            isAdminActive();

        /* =============================================
           ADMIN ACCESS CONTROLS THE DEBUG SYSTEM
        ============================================= */

        window.projectDebugStatus =
            administratorActive;

        window.projectDebugAllEnabled =
            administratorActive && enabled === true;


        /* =============================================
           UPDATE PAGE
        ============================================= */

        updateProjectSection();

        updateButton();


        /* =============================================
           UPDATE EXISTING PAGE VISIBILITY CONTROLLER
        ============================================= */

        if (
            typeof window.updateProjectPageVisibility ===
            "function"
        ) {

            window.updateProjectPageVisibility();

        }


        /* =============================================
           NOTIFY INFORMATION LOADER
        ============================================= */

        notifyDebugInformation();


        /* =============================================
           REPORT
        ============================================= */

        console.log(
            "[PROJECT DEBUG BUTTON]",
            {
                source: source || "unknown",
                administratorActive,
                debugEnabled:
                    window.projectDebugAllEnabled,
                projectData:
                    document.getElementById(SECTION_ID)
                        ?.dataset.projectData
            }
        );

    }


    /* =====================================================
       AUTOMATIC ADMINISTRATOR SYNCHRONIZATION
    ===================================================== */

    function synchronizeWithAccount(source) {

        if (isAdminActive()) {

            /* Admin Mode ON automatically shows information. */

            setDebugEnabled(
                true,
                source || "administrator-active"
            );

        } else {

            /* Losing administrator access hides information. */

            setDebugEnabled(
                false,
                source || "administrator-inactive"
            );

        }

    }


    /* =====================================================
       BUTTON CLICK
    ===================================================== */

    function handleButtonClick() {

        if (!isAdminActive()) {

            setDebugEnabled(
                false,
                "unauthorized-click"
            );

            return;

        }

        const currentlyEnabled =
            window.projectDebugAllEnabled === true;

        setDebugEnabled(
            !currentlyEnabled,
            "button-click"
        );

    }


    /* =====================================================
       ACCOUNT STATUS EVENTS
    ===================================================== */

    window.addEventListener(
        "accountStatusChanged",
        function () {

            synchronizeWithAccount(
                "accountStatusChanged"
            );

        }
    );

    window.addEventListener(
        "adminModeChanged",
        function () {

            synchronizeWithAccount(
                "adminModeChanged"
            );

        }
    );


    /* =====================================================
       INITIALIZE
    ===================================================== */

    function initialize() {

        const button =
            document.getElementById(BUTTON_ID);

        if (!button) {

            console.error(
                "[PROJECT DEBUG BUTTON] Cannot initialize. Button missing:",
                BUTTON_ID
            );

            return;

        }

        button.addEventListener(
            "click",
            handleButtonClick
        );

        synchronizeWithAccount(
            "initialization"
        );

        console.log(
            "[PROJECT DEBUG BUTTON] INITIALIZED",
            {
                buttonFound: true,
                administratorActive: isAdminActive(),
                debugEnabled:
                    window.projectDebugAllEnabled === true
            }
        );

    }


    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialize
        );

    } else {

        initialize();

    }

})();
