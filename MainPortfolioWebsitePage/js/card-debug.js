
"use strict";

(() => {

    /* =====================================================
       PROJECT CARD DEBUG

       RESPONSIBILITIES:
       01. Check the existing DebugMode system.
       02. Send debug reports to DebugMode when enabled.
       03. Display the debug window only when DebugMode is enabled.
       04. Copy debug reports.
       05. Close the debug window.
       06. Display errors through the existing debug system.

       DEBUG MODE OFF:
       - No debug popup.
       - No admin debug panel messages.
       - Console logging remains available.

       DOES NOT:
       - Load project JSON.
       - Build URLs.
       - Navigate.
       - Enable DebugMode.
    ===================================================== */


    /* =====================================================
       STATE
    ===================================================== */

    let debugWindow = null;
    let debugMessageElement = null;


    /* =====================================================
       CHECK EXISTING DEBUG MODE

       Uses the existing window.DebugMode API.

       Does not create another debug-mode system.
       Does not enable DebugMode automatically.
    ===================================================== */

    function isDebugModeEnabled() {

        try {

            return (
                window.DebugMode?.isEnabled?.() === true
            );

        } catch (error) {

            console.warn(
                "[ProjectCardDebug] Could not check DebugMode:",
                error
            );

            return false;
        }
    }


    /* =====================================================
       DEBUG WINDOW STYLES
    ===================================================== */

    function installDebugStyles() {

        if (
            document.getElementById(
                "project-card-debug-styles"
            )
        ) {
            return;
        }

        const style = document.createElement("style");

        style.id = "project-card-debug-styles";

        style.textContent = `
            #project-card-debug-window {
                position: fixed;
                inset: 0;
                z-index: 2147483647;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 16px;
                background: rgba(0,0,0,.75);
                font-family: Arial, sans-serif;
                box-sizing: border-box;
            }

            #project-card-debug-window * {
                box-sizing: border-box;
            }

            #project-card-debug-panel {
                display: flex;
                flex-direction: column;
                width: 100%;
                max-width: 750px;
                max-height: 85vh;
                background: #1e1e1e;
                color: white;
                border: 1px solid #555;
                border-radius: 10px;
                overflow: hidden;
                box-shadow: 0 10px 40px rgba(0,0,0,.6);
            }

            #project-card-debug-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 14px 16px;
                background: #292929;
                border-bottom: 1px solid #444;
            }

            #project-card-debug-title {
                font-size: 16px;
                font-weight: bold;
                margin: 0;
                overflow-wrap: anywhere;
            }

            #project-card-debug-content {
                padding: 16px;
                overflow: auto;
                min-height: 100px;
                max-height: 60vh;
            }

            #project-card-debug-message {
                margin: 0;
                color: #eee;
                font-family: Consolas, monospace;
                font-size: 13px;
                line-height: 1.6;
                white-space: pre-wrap;
                overflow-wrap: anywhere;
                user-select: text;
            }

            #project-card-debug-footer {
                display: flex;
                justify-content: flex-end;
                flex-wrap: wrap;
                gap: 10px;
                padding: 12px 16px;
                background: #292929;
                border-top: 1px solid #444;
            }

            .project-card-debug-button {
                min-width: 100px;
                padding: 10px 16px;
                border: 1px solid #666;
                border-radius: 6px;
                cursor: pointer;
                font-size: 13px;
                font-weight: bold;
            }

            #project-card-debug-copy {
                background: #1769aa;
                color: white;
                border-color: #287fc4;
            }

            #project-card-debug-copy:hover {
                background: #2185d0;
            }

            #project-card-debug-close {
                background: #444;
                color: white;
            }

            #project-card-debug-close:hover {
                background: #5a5a5a;
            }

            #project-card-debug-copy-status {
                margin-right: auto;
                align-self: center;
                color: #9be29b;
                font-size: 12px;
            }
        `;

        document.head.appendChild(style);
    }


    /* =====================================================
       CLOSE DEBUG WINDOW
    ===================================================== */

    function closeDebugWindow() {

        if (debugWindow) {
            debugWindow.remove();
        }

        debugWindow = null;
        debugMessageElement = null;
    }


    /* =====================================================
       CREATE DEBUG WINDOW
    ===================================================== */

    function createDebugWindow() {

        if (debugWindow) {
            return;
        }

        installDebugStyles();

        debugWindow = document.createElement("div");
        debugWindow.id = "project-card-debug-window";

        const panel = document.createElement("div");
        panel.id = "project-card-debug-panel";

        const header = document.createElement("div");
        header.id = "project-card-debug-header";

        const title = document.createElement("h2");
        title.id = "project-card-debug-title";
        title.textContent = "Project Card Debug";

        header.appendChild(title);

        const content = document.createElement("div");
        content.id = "project-card-debug-content";

        debugMessageElement = document.createElement("pre");
        debugMessageElement.id = "project-card-debug-message";

        content.appendChild(debugMessageElement);

        const footer = document.createElement("div");
        footer.id = "project-card-debug-footer";

        const copyStatus = document.createElement("span");
        copyStatus.id = "project-card-debug-copy-status";

        const copyButton = document.createElement("button");
        copyButton.type = "button";
        copyButton.id = "project-card-debug-copy";
        copyButton.className = "project-card-debug-button";
        copyButton.textContent = "Copy";

        const closeButton = document.createElement("button");
        closeButton.type = "button";
        closeButton.id = "project-card-debug-close";
        closeButton.className = "project-card-debug-button";
        closeButton.textContent = "Close";


        /* =============================================
           COPY DEBUG REPORT
        ============================================= */

        copyButton.addEventListener("click", async () => {

            if (!isDebugModeEnabled()) {
                closeDebugWindow();
                return;
            }

            const text =
                debugMessageElement?.textContent || "";

            try {

                await navigator.clipboard.writeText(text);

                copyStatus.textContent =
                    "Copied successfully.";

            } catch (error) {

                try {

                    const textarea =
                        document.createElement("textarea");

                    textarea.value = text;
                    textarea.style.position = "fixed";
                    textarea.style.opacity = "0";

                    document.body.appendChild(textarea);

                    textarea.select();

                    const copied =
                        document.execCommand("copy");

                    textarea.remove();

                    copyStatus.textContent = copied
                        ? "Copied successfully."
                        : "Copy failed. Select the text manually.";

                } catch (fallbackError) {

                    copyStatus.textContent =
                        "Copy failed. Select the text manually.";
                }
            }
        });


        /* =============================================
           CLOSE DEBUG REPORT
        ============================================= */

        closeButton.addEventListener(
            "click",
            closeDebugWindow
        );

        footer.appendChild(copyStatus);
        footer.appendChild(copyButton);
        footer.appendChild(closeButton);

        panel.appendChild(header);
        panel.appendChild(content);
        panel.appendChild(footer);

        debugWindow.appendChild(panel);

        document.body.appendChild(debugWindow);
    }


    /* =====================================================
       SHOW DEBUG MESSAGE

       Only displays the popup when DebugMode is ON.
    ===================================================== */

    function showMessage(
        message,
        title = "Project Card Debug"
    ) {

        if (!isDebugModeEnabled()) {

            closeDebugWindow();

            return false;
        }

        createDebugWindow();

        const titleElement =
            document.getElementById(
                "project-card-debug-title"
            );

        const copyStatus =
            document.getElementById(
                "project-card-debug-copy-status"
            );

        if (titleElement) {
            titleElement.textContent = title;
        }

        if (debugMessageElement) {
            debugMessageElement.textContent =
                String(message);
        }

        if (copyStatus) {
            copyStatus.textContent = "";
        }

        debugWindow.style.display = "flex";

        return true;
    }


    /* =====================================================
       DEBUG LOGGING

       Always writes to the browser console.

       Only forwards to the existing DebugMode system
       when DebugMode is enabled.
    ===================================================== */

    function log(...args) {

        console.log("[ProjectCardNavigation]", ...args);

        if (!isDebugModeEnabled()) {
            return false;
        }

        try {

            window.DebugMode.log(...args);

            return true;

        } catch (error) {

            console.warn(
                "[ProjectCardDebug] DebugMode logging failed:",
                error
            );

            return false;
        }
    }


    /* =====================================================
       ERROR REPORTING

       Console errors remain available when DebugMode
       is disabled.

       The popup is only shown when DebugMode is enabled.
    ===================================================== */

    function showError(message, error = null) {

        console.error(
            "[ProjectCardNavigation]",
            message,
            error || ""
        );

        const report = [

            "PROJECT CARD NAVIGATION ERROR",

            "=============================",

            "",

            message

        ];

        if (error?.message) {

            report.push(
                "",
                "ERROR DETAILS:",
                error.message
            );
        }

        if (error?.stack) {

            report.push(
                "",
                "STACK TRACE:",
                error.stack
            );
        }

        return showMessage(
            report.join("\n"),
            "Project Card Navigation Error"
        );
    }


    /* =====================================================
       PUBLIC DEBUG API

       Other project-card scripts use this API.

       They do not need to know how DebugMode works.
    ===================================================== */

    window.ProjectCardDebug = Object.freeze({

        log,

        showMessage,

        showError,

        close: closeDebugWindow,

        isEnabled: isDebugModeEnabled

    });


    /* =====================================================
       PUBLIC DEBUG WINDOW ACCESS

       Only displays when the existing DebugMode
       system reports that debugging is enabled.
    ===================================================== */

    window.showProjectCardNavigationDebug = function(data) {

        if (!isDebugModeEnabled()) {
            return false;
        }

        return showMessage(
            JSON.stringify(data, null, 4),
            "Project Card Navigation Status"
        );
    };


    /* =====================================================
       WATCH DEBUG MODE CHANGES

       Immediately close the project-card debug window
       when DebugMode is switched OFF.
    ===================================================== */

    window.addEventListener(
        "debugModeChanged",
        event => {

            if (event.detail?.enabled !== true) {
                closeDebugWindow();
            }

        }
    );


    /* =====================================================
       FINAL SCRIPT REPORT
    ===================================================== */

    console.log(
        "[ProjectCardDebug] Debug system initialized.",
        {
            debugModeEnabled: isDebugModeEnabled()
        }
    );

})();
