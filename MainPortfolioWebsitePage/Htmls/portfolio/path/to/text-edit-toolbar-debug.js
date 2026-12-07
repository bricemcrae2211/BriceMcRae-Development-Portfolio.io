
"use strict";

(function () {

    /* =============================================
       TEXT EDIT TOOLBAR DEBUG PANEL
    ============================================= */

    const SETTINGS = {
        ENABLED: true,
        PANEL_ID: "textEditToolbarDebugPanel",
        TITLE: "Text Edit Toolbar Debug",
        MAX_MESSAGES: 300
    };

    const messages = [];

    let panel = null;
    let messageContainer = null;
    let statusElement = null;

    // Tracks the latest Debug Mode event.
    let debugModeActive = false;


    /* =============================================
       DEBUG MODE STATUS
    ============================================= */

    function isDebugModeEnabled() {

        if (!SETTINGS.ENABLED) {
            return false;
        }

        if (window.DebugMode &&
            typeof window.DebugMode.isEnabled === "function") {

            return window.DebugMode.isEnabled() === true;

        }

        return debugModeActive;

    }


    /* =============================================
       MESSAGE STORAGE
    ============================================= */

    function addMessage(type, message, details = null) {

        const entry = {
            time: new Date().toLocaleTimeString(),
            timestamp: new Date().toISOString(),
            type,
            message: String(message),
            details
        };

        messages.push(entry);

        if (messages.length > SETTINGS.MAX_MESSAGES) {
            messages.shift();
        }

        if (type === "ERROR") {
            console.error("[TEXT EDIT TOOLBAR]", message, details ?? "");
        } else if (type === "WARNING") {
            console.warn("[TEXT EDIT TOOLBAR]", message, details ?? "");
        } else {
            console.log("[TEXT EDIT TOOLBAR]", message, details ?? "");
        }

        renderMessages();
        updateStatus();
    }


    function info(message, details = null) {
        addMessage("INFO", message, details);
    }

    function success(message, details = null) {
        addMessage("SUCCESS", message, details);
    }

    function warning(message, details = null) {
        addMessage("WARNING", message, details);
    }

    function error(message, details = null) {
        addMessage("ERROR", message, details);
    }


    /* =============================================
       REPORT
    ============================================= */

    function generateReport() {

        return JSON.stringify({
            title: SETTINGS.TITLE,
            generatedAt: new Date().toISOString(),
            debugModeEnabled: isDebugModeEnabled(),
            totalMessages: messages.length,
            messages
        }, null, 4);

    }


    /* =============================================
       MESSAGE COLORS
    ============================================= */

    function getMessageColor(type) {

        switch (type) {
            case "SUCCESS":
                return "#45c46a";

            case "WARNING":
                return "#e6b83f";

            case "ERROR":
                return "#ed5555";

            default:
                return "#55aaff";
        }

    }


    /* =============================================
       UPDATE STATUS
    ============================================= */

    function updateStatus() {

        if (!isDebugModeEnabled()) return;
        if (!statusElement) return;

        const errors = messages.filter(
            item => item.type === "ERROR"
        ).length;

        const warnings = messages.filter(
            item => item.type === "WARNING"
        ).length;

        statusElement.textContent =
            `Messages: ${messages.length} | ` +
            `Warnings: ${warnings} | ` +
            `Errors: ${errors}`;

    }


    /* =============================================
       RENDER MESSAGES
    ============================================= */

    function renderMessages() {

        if (!isDebugModeEnabled()) return;
        if (!messageContainer) return;

        messageContainer.replaceChildren();

        if (messages.length === 0) {

            const empty = document.createElement("div");

            empty.textContent =
                "No debug messages have been recorded.";

            empty.style.padding = "12px";
            empty.style.color = "#aaaaaa";

            messageContainer.appendChild(empty);

            return;

        }

        for (const entry of messages) {

            const item = document.createElement("div");

            item.style.cssText = `
                padding: 9px;
                margin-bottom: 7px;
                background: #242424;
                border: 1px solid #444;
                border-left: 4px solid ${getMessageColor(entry.type)};
                border-radius: 4px;
                overflow-wrap: anywhere;
            `;

            const heading = document.createElement("div");

            heading.style.cssText = `
                display: flex;
                justify-content: space-between;
                gap: 10px;
                margin-bottom: 5px;
                color: ${getMessageColor(entry.type)};
                font-weight: bold;
            `;

            const type = document.createElement("span");
            type.textContent = entry.type;

            const time = document.createElement("span");
            time.textContent = entry.time;

            time.style.cssText = `
                color: #aaa;
                font-size: 11px;
                font-weight: normal;
            `;

            heading.append(type, time);

            const message = document.createElement("div");

            message.textContent = entry.message;

            message.style.cssText = `
                color: white;
                white-space: pre-wrap;
                line-height: 1.5;
            `;

            item.append(heading, message);

            if (entry.details !== null) {

                const details = document.createElement("pre");

                details.textContent =
                    typeof entry.details === "string"
                        ? entry.details
                        : JSON.stringify(entry.details, null, 4);

                details.style.cssText = `
                    margin: 8px 0 0;
                    padding: 8px;
                    background: #101010;
                    color: #ccc;
                    white-space: pre-wrap;
                    overflow-wrap: anywhere;
                    font-size: 11px;
                    max-height: 180px;
                    overflow: auto;
                `;

                item.appendChild(details);

            }

            messageContainer.appendChild(item);

        }

        messageContainer.scrollTop =
            messageContainer.scrollHeight;

    }


    /* =============================================
       CREATE BUTTON
    ============================================= */

    function createButton(label, background) {

        const button = document.createElement("button");

        button.type = "button";
        button.textContent = label;

        button.style.cssText = `
            padding: 8px 11px;
            border: none;
            border-radius: 5px;
            background: ${background};
            color: white;
            font-size: 12px;
            font-weight: bold;
            cursor: pointer;
        `;

        return button;

    }


    /* =============================================
       REMOVE PANEL
    ============================================= */

    function removePanel() {

        document.getElementById(
            SETTINGS.PANEL_ID
        )?.remove();

        panel = null;
        messageContainer = null;
        statusElement = null;

    }


    /* =============================================
       CREATE PANEL

       Uses the latest event state or controller state.
    ============================================= */

    function createPanel() {

        if (!isDebugModeEnabled()) {
            removePanel();
            return;
        }

        if (!document.body) {

            document.addEventListener(
                "DOMContentLoaded",
                createPanel,
                { once: true }
            );

            return;

        }

        const existing = document.getElementById(
            SETTINGS.PANEL_ID
        );

        if (existing) {

            panel = existing;

            messageContainer = existing.querySelector(
                "[data-toolbar-debug-messages]"
            );

            statusElement = existing.querySelector(
                "[data-toolbar-debug-status]"
            );

            renderMessages();
            updateStatus();

            return;

        }


        /* =============================================
           PANEL CONTAINER
        ============================================= */

        panel = document.createElement("section");

        panel.id = SETTINGS.PANEL_ID;

        panel.style.cssText = `
            position: fixed;
            top: 12px;
            left: 12px;
            width: min(560px, calc(100vw - 24px));
            max-height: 85vh;
            display: flex;
            flex-direction: column;
            gap: 10px;
            padding: 14px;
            box-sizing: border-box;
            overflow: hidden;
            background: #171717;
            color: white;
            border: 2px solid #555;
            border-radius: 8px;
            box-shadow: 0 5px 30px rgba(0,0,0,0.7);
            z-index: 2147483647;
            font-family: Arial, sans-serif;
            font-size: 13px;
        `;


        /* =============================================
           TITLE
        ============================================= */

        const heading = document.createElement("h2");

        heading.textContent = SETTINGS.TITLE;

        heading.style.cssText = `
            margin: 0;
            font-size: 18px;
        `;


        /* =============================================
           STATUS
        ============================================= */

        statusElement = document.createElement("div");

        statusElement.dataset.toolbarDebugStatus = "true";

        statusElement.style.cssText = `
            padding: 9px;
            background: #292929;
            border: 1px solid #444;
            border-radius: 5px;
        `;


        /* =============================================
           MESSAGE LIST
        ============================================= */

        messageContainer = document.createElement("div");

        messageContainer.dataset.toolbarDebugMessages = "true";

        messageContainer.style.cssText = `
            display: flex;
            flex-direction: column;
            min-height: 150px;
            max-height: 55vh;
            overflow-y: auto;
            padding: 5px;
            background: #101010;
            border: 1px solid #444;
            border-radius: 5px;
        `;


        /* =============================================
           CONTROLS
        ============================================= */

        const controls = document.createElement("div");

        controls.style.cssText = `
            display: flex;
            justify-content: flex-end;
            flex-wrap: wrap;
            gap: 8px;
        `;


        /* CLEAR BUTTON
        ============================================= */

        const clearButton = createButton(
            "Clear Messages",
            "#555"
        );

        clearButton.addEventListener("click", () => {

            if (!isDebugModeEnabled()) {
                removePanel();
                return;
            }

            messages.length = 0;

            renderMessages();
            updateStatus();

            info("Debug message history cleared.");

        });


        /* COPY BUTTON
        ============================================= */

        const copyButton = createButton(
            "Copy Report",
            "#2678db"
        );

        copyButton.addEventListener("click", async () => {

            if (!isDebugModeEnabled()) {
                removePanel();
                return;
            }

            try {

                await navigator.clipboard.writeText(
                    generateReport()
                );

                if (!isDebugModeEnabled()) {
                    removePanel();
                    return;
                }

                copyButton.textContent = "Copied";

            } catch (copyError) {

                error(
                    "Could not copy the debug report.",
                    copyError.message
                );

            }

        });


        /* CLOSE BUTTON
        ============================================= */

        const closeButton = createButton(
            "Close",
            "#a83232"
        );

        closeButton.addEventListener("click", removePanel);


        /* =============================================
           ASSEMBLE PANEL
        ============================================= */

        controls.append(
            clearButton,
            copyButton,
            closeButton
        );

        panel.append(
            heading,
            statusElement,
            messageContainer,
            controls
        );

        document.body.appendChild(panel);

        renderMessages();
        updateStatus();

        info("Debug panel displayed.");

    }


    /* =============================================
       DEBUG MODE EVENT

       This is the important part.

       When the controller announces ON:
       - Update local state.
       - Create the panel immediately.

       When the controller announces OFF:
       - Update local state.
       - Remove the panel immediately.
    ============================================= */

    window.addEventListener(
        "debugModeChanged",
        function (event) {

            const enabled =
                event.detail?.enabled === true;

            debugModeActive = enabled;

            if (enabled) {

                createPanel();

                info(
                    "Administrator Debug Mode enabled. Text Edit Toolbar debugging is active."
                );

            } else {

                removePanel();

            }

        }
    );


    /* =============================================
       PUBLIC API
    ============================================= */

    window.TextEditToolbarDebug = Object.freeze({

        info,
        success,
        warning,
        error,

        createPanel,
        removePanel,

        generateReport,

        isDebugModeEnabled,

        getMessages: function () {
            return messages.slice();
        }

    });


    /* =============================================
       INITIAL STATE

       Handles the case where Debug Mode was already
       ON before this script finished loading.
    ============================================= */

    debugModeActive =
        window.DebugMode?.isEnabled?.() === true;

    if (debugModeActive) {

        createPanel();

        info(
            "Text Edit Toolbar Debug initialized."
        );

    }

})();
