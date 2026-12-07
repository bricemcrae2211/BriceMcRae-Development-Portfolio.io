
"use strict";

(() => {

    /* =========================================
       CONFIGURATION
    ========================================= */

    const BUTTON_ID = "toggleProjectDebug";
    const SECTION_ID = "projectsSection";

    const STATUS_ID = "projectStatusPanel";
    const DIAGNOSTICS_ID = "projectDiagnosticsSection";
    const INFORMATION_ID = "allProjectInformationSection";
    const CONTROLS_ID = "projectDiagnosticsControls";

    const DEFAULT_DEBUG_ENABLED = false;

    let debugEnabled = DEFAULT_DEBUG_ENABLED;

    const observedStatusScripts = new WeakSet();


    /* =========================================
       GLOBAL DEBUG STATUS
    ========================================= */

    window.projectDebugStatus = debugEnabled;


    /* =========================================
       GET STATUS WINDOWS
    ========================================= */

    function getStatusWindows() {

        const windows = new Set();

        try {
            windows.add(window);
            windows.add(window.parent);
            windows.add(window.top);
        } catch (error) {

            console.warn(
                "[PROJECT DEBUG TOGGLE] Window access failed:",
                error
            );

        }

        return windows;

    }


    /* =========================================
       CHECK ADMIN STATUS
    ========================================= */

    function isAdminStatus(account) {

        return (
            account?.isSignedIn === true &&
            account?.isanadmin === true &&
            account?.isadmin === true
        );

    }


    /* =========================================
       OBSERVE ACCOUNT STATUS SCRIPT
    ========================================= */

    function observeStatusScript(script) {

        if (observedStatusScripts.has(script)) {
            return;
        }

        observedStatusScripts.add(script);

        script.addEventListener(
            "load",
            updateControlsVisibility,
            { once: true }
        );

        script.addEventListener(
            "error",
            updateControlsVisibility,
            { once: true }
        );

    }


    /* =========================================
       GET ACCOUNT STATUS
    ========================================= */

    function getAccountStatusState() {

        let statusScriptFound = false;

        for (const target of getStatusWindows()) {

            try {

                const account = target.AccountStatus;

                if (
                    account &&
                    typeof account === "object"
                ) {

                    return {
                        scriptFound: true,
                        isAdmin: isAdminStatus(account)
                    };

                }

                const scripts =
                    target.document.querySelectorAll(
                        "script[src]"
                    );

                scripts.forEach(script => {

                    const source = new URL(
                        script.src,
                        target.location.href
                    );

                    if (
                        source.pathname
                            .toLowerCase()
                            .endsWith("/account-status.js")
                    ) {

                        statusScriptFound = true;

                        observeStatusScript(script);

                    }

                });

            } catch (error) {

                console.warn(
                    "[PROJECT DEBUG TOGGLE] Could not read account status:",
                    error
                );

            }

        }

        return {
            scriptFound: statusScriptFound,
            isAdmin: false
        };

    }


    /* =========================================
       UPDATE CONTROL VISIBILITY
    ========================================= */

    function updateControlsVisibility() {

        const controls =
            document.getElementById(CONTROLS_ID);

        if (!controls) {
            return;
        }

        const accountStatus =
            getAccountStatusState();

        controls.hidden =
            accountStatus.scriptFound &&
            !accountStatus.isAdmin;

    }


    /* =========================================
       ACCOUNT STATUS LISTENERS
    ========================================= */

    function connectAccountStatusListeners() {

        getStatusWindows().forEach(target => {

            try {

                target.addEventListener(
                    "accountStatusChanged",
                    updateControlsVisibility
                );

                target.addEventListener(
                    "adminModeChanged",
                    updateControlsVisibility
                );

            } catch (error) {

                console.warn(
                    "[PROJECT DEBUG TOGGLE] Could not connect account listeners:",
                    error
                );

            }

        });

    }


    /* =========================================
       UPDATE DEBUG BUTTON
    ========================================= */

    function updateButton(button) {

        if (!button) {
            return;
        }

        button.textContent =
            "Project Debug: " +
            (debugEnabled ? "On" : "Off");

        button.setAttribute(
            "aria-pressed",
            String(debugEnabled)
        );

        button.setAttribute(
            "aria-label",
            debugEnabled
                ? "Turn project debug off"
                : "Turn project debug on"
        );

        button.classList.toggle(
            "debug-toggle-on",
            debugEnabled
        );

        button.classList.toggle(
            "debug-toggle-off",
            !debugEnabled
        );

    }


    /* =========================================
       UPDATE DEBUG SECTION VISIBILITY
    ========================================= */

    function updateDebugSections() {

        const section =
            document.getElementById(SECTION_ID);

        if (!section) {

            console.error(
                "[PROJECT DEBUG TOGGLE] Projects section not found."
            );

            return;

        }

        const state =
            debugEnabled ? "on" : "off";

        section.dataset.projectDebug = state;


        /* PROJECT STATUS */

        const status =
            document.getElementById(STATUS_ID);

        if (status) {

            status.hidden = !debugEnabled;

        }


        /* PROJECT DIAGNOSTICS */

        const diagnostics =
            document.getElementById(DIAGNOSTICS_ID);

        if (diagnostics) {

            diagnostics.hidden = !debugEnabled;

        }


        /* ALL PROJECT INFORMATION */

        const information =
            document.getElementById(INFORMATION_ID);

        if (information) {

            information.hidden = !debugEnabled;

        }

    }


    /* =========================================
       SEND DEBUG STATUS TO PROJECT CARDS
    ========================================= */

    function sendCardDebugStatus(frame) {

        if (!frame?.contentWindow) {
            return;
        }

        try {

            frame.contentWindow.postMessage(
                {
                    type: "project-card-debug-visibility",
                    enabled: debugEnabled
                },
                window.location.origin
            );

        } catch (error) {

            console.error(
                "[PROJECT DEBUG TOGGLE] Card communication failed:",
                error
            );

        }

    }


    /* =========================================
       CONNECT CARD DEBUG STATUS
    ========================================= */

    function connectCardDebugStatus(slot) {

        const frame = slot?.cardFrame;

        if (!frame) {
            return;
        }

        if (
            frame.dataset.debugVisibilityConnected !== "true"
        ) {

            frame.dataset.debugVisibilityConnected = "true";

            frame.addEventListener(
                "load",
                () => sendCardDebugStatus(frame)
            );

        }

        sendCardDebugStatus(frame);

    }


    /* =========================================
       CONNECT ALL PROJECT CARDS
    ========================================= */

    function connectAllCardDebugStatus() {

        const slots =
            window.ProjectSlotMaker?.getAll?.() || [];

        slots.forEach(connectCardDebugStatus);

    }


    /* =========================================
       SET DEBUG STATE
    ========================================= */

    function setDebugEnabled(enabled, button) {

        debugEnabled = enabled === true;

        window.projectDebugStatus = debugEnabled;


        /* UPDATE ALL DEBUG SECTIONS */

        updateDebugSections();


        /* UPDATE BUTTON */

        updateButton(button);


        /* UPDATE PROJECT CARD IFRAMES */

        connectAllCardDebugStatus();


        /* DEBUG LOG */

        window.DebugMode?.log(
            "[PROJECT DEBUG TOGGLE] STATUS:",
            debugEnabled ? "ON" : "OFF"
        );


        /* DISPATCH DEBUG STATE EVENT */

        document.dispatchEvent(
            new CustomEvent(
                "projectDebugModeChanged",
                {
                    detail: {
                        enabled: debugEnabled,
                        state: debugEnabled ? "on" : "off"
                    }
                }
            )
        );

        return debugEnabled;

    }


    /* =========================================
       INITIALIZE
    ========================================= */

    function initialize() {

        const button =
            document.getElementById(BUTTON_ID);

        if (!button) {

            console.error(
                "[PROJECT DEBUG TOGGLE] Button not found:",
                BUTTON_ID
            );

            return;

        }


        /* BUTTON CLICK */

        button.addEventListener(
            "click",
            () => {

                if (window.DebugMode?.setEnabled) {

                    window.DebugMode.setEnabled(
                        window.DebugMode.isEnabled() !== true
                    );

                    return;

                }

                setDebugEnabled(
                    !debugEnabled,
                    button
                );

            }
        );


        /* GLOBAL DEBUG MODE EVENT */

        window.addEventListener(
            "debugModeChanged",
            event => {

                setDebugEnabled(
                    event.detail?.enabled === true,
                    button
                );

            }
        );


        /* ACCOUNT STATUS */

        connectAccountStatusListeners();

        updateControlsVisibility();


        /* PROJECT SLOT CREATION */

        window.addEventListener(
            "projectSlotsCreated",
            connectAllCardDebugStatus
        );


        /* INITIAL DEBUG STATE */

        setDebugEnabled(
            window.DebugMode?.isEnabled?.() === true ||
            DEFAULT_DEBUG_ENABLED,
            button
        );


        /* PUBLIC API */

        window.ProjectDebugToggle = Object.freeze({

            enable: () =>
                setDebugEnabled(true, button),

            disable: () =>
                setDebugEnabled(false, button),

            toggle: () =>
                setDebugEnabled(!debugEnabled, button),

            setEnabled: enabled =>
                setDebugEnabled(enabled, button),

            isEnabled: () => debugEnabled

        });


        console.log(
            "[PROJECT DEBUG TOGGLE] Initialized:",
            debugEnabled ? "ON" : "OFF"
        );

    }


    /* =========================================
       START
    ========================================= */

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
