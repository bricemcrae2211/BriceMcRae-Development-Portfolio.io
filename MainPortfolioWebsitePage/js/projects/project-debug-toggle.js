"use strict";

(() => {

    const BUTTON_ID = "toggleProjectDebug";
    const SECTION_ID = "projectsSection";
    const DEFAULT_DEBUG_ENABLED = false;

    let debugEnabled = DEFAULT_DEBUG_ENABLED;
    const observedStatusScripts = new WeakSet();

    window.projectDebugStatus = debugEnabled;

    function getStatusWindows() {

        return new Set([
            window,
            window.parent,
            window.top
        ]);

    }

    function isAdminStatus(account) {

        return (
            account?.isSignedIn === true &&
            account?.isanadmin === true &&
            account?.isadmin === true
        );

    }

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

    function getAccountStatusState() {

        let statusScriptFound = false;

        for (const target of getStatusWindows()) {

            try {

                const account = target.AccountStatus;

                if (account && typeof account === "object") {
                    return {
                        scriptFound: true,
                        isAdmin: isAdminStatus(account)
                    };
                }

                const scripts =
                    target.document.querySelectorAll("script[src]");

                scripts.forEach(script => {

                    const source =
                        new URL(script.src, target.location.href);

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

    function updateControlsVisibility() {

        const controls =
            document.getElementById("projectDiagnosticsControls");

        if (!controls) {
            console.error(
                "[PROJECT DEBUG TOGGLE] Diagnostics controls not found."
            );
            return;
        }

        const accountStatus = getAccountStatusState();

        controls.hidden =
            accountStatus.scriptFound &&
            !accountStatus.isAdmin;

    }

    function connectAccountStatusListeners() {

        getStatusWindows().forEach(target => {

            target.addEventListener(
                "accountStatusChanged",
                updateControlsVisibility
            );

            target.addEventListener(
                "adminModeChanged",
                updateControlsVisibility
            );

        });

    }

    function updateButton(button) {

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

    function sendCardDebugStatus(frame) {

        if (!frame?.contentWindow) {
            return;
        }

        frame.contentWindow.postMessage(
            {
                type: "project-card-debug-visibility",
                enabled: debugEnabled
            },
            window.location.origin
        );

    }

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

    function connectAllCardDebugStatus() {

        const slots =
            window.ProjectSlotMaker?.getAll?.() || [];

        slots.forEach(connectCardDebugStatus);

    }

    function setDebugEnabled(enabled, button) {

        debugEnabled = enabled === true;
        window.projectDebugStatus = debugEnabled;

        const section =
            document.getElementById(SECTION_ID);

        if (!section) {
            throw new Error(
                "Projects section was not found."
            );
        }

        section.dataset.projectDebug =
            debugEnabled ? "on" : "off";

        updateButton(button);
        connectAllCardDebugStatus();

        window.DebugMode?.log(
            "[PROJECT DEBUG TOGGLE] STATUS:",
            debugEnabled ? "ON" : "OFF"
        );

        return debugEnabled;

    }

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

        button.addEventListener("click", () => {

            if (window.DebugMode?.setEnabled) {
                window.DebugMode.setEnabled(
                    window.DebugMode.isEnabled() !== true
                );
                return;
            }

            setDebugEnabled(!debugEnabled, button);

        });

        window.addEventListener(
            "debugModeChanged",
            event => setDebugEnabled(
                event.detail?.enabled === true,
                button
            )
        );

        connectAccountStatusListeners();
        updateControlsVisibility();

        window.addEventListener(
            "projectSlotsCreated",
            connectAllCardDebugStatus
        );

        setDebugEnabled(
            window.DebugMode?.isEnabled?.() === true ||
                DEFAULT_DEBUG_ENABLED,
            button
        );

        window.ProjectDebugToggle = Object.freeze({

            enable: () => setDebugEnabled(true, button),

            disable: () => setDebugEnabled(false, button),

            toggle: () =>
                setDebugEnabled(!debugEnabled, button),

            setEnabled: enabled =>
                setDebugEnabled(enabled, button),

            isEnabled: () => debugEnabled

        });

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

})();
