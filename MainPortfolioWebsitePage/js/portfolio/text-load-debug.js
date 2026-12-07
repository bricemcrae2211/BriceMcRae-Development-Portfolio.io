
"use strict";

/* =========================================================
   TEXT OVERRIDE LOADER DEBUG

   RESPONSIBILITIES:
   01. Display the debug panel ONLY when Debug Mode is ON.
   02. Hide the debug panel immediately when Debug Mode is OFF.
   03. Generate the complete debug report on demand.
   04. Display loading status.
   05. Track debug events, errors, and warnings.
   06. Copy and select debug reports.

   DOES NOT:
   - Load overrides.json.
   - Restore text.
   - Find CSS selectors.
   - Modify page content.
   - Enable Debug Mode.
   - Open the panel during normal page initialization.

   PUBLIC API:
   window.TextOverrideDebug

   DEBUG MODE:
   - Uses window.DebugMode.isEnabled().
   - Listens for debugModeChanged.
   - Requires administrator Debug Mode.
========================================================= */

(() => {

    /* =====================================================
       SETTINGS
    ===================================================== */

    const SETTINGS = Object.freeze({

        ENABLED: true,

        PANEL_ID: "textOverrideDebugPanel",

        TITLE: "Text Override Loader Debug"

    });

    /* =====================================================
       DEBUG DATA
    ===================================================== */

    const data = {

        startedAt: null,
        completedAt: null,

        status: "Not started",
        stage: "Waiting for initialization",

        loaderURL: null,
        repositoryRoot: null,
        overridesURL: null,

        currentPage: null,
        originalPagePath: null,
        normalizedPagePath: null,

        httpStatus: null,
        httpStatusText: null,
        responseURL: null,
        responseContentType: null,

        fileSize: null,

        jsonValid: false,
        jsonVersion: null,

        availablePages: [],

        savedSelectorCount: 0,

        restoredSelectors: [],
        missingSelectors: [],
        invalidSelectors: [],
        failedSelectors: [],

        errors: [],
        warnings: [],
        events: []

    };

    /* =====================================================
       LOADER STATE
    ===================================================== */

    let loaderState = {

        loadStarted: false,
        loadCompleted: false,

        pendingCount: 0,
        restoredCount: 0,
        failedCount: 0,

        observerRunning: false

    };

    /* =====================================================
       PANEL REFERENCES
    ===================================================== */

    let debugPanel = null;

    let debugReportElement = null;

    let debugStatusElement = null;

    /* =====================================================
       DEBUG MODE CHECK

       This is the ONLY condition that permits the panel
       to be displayed.
    ===================================================== */

    function isDebugModeEnabled() {

        return (
            SETTINGS.ENABLED === true &&
            window.DebugMode?.isEnabled?.() === true
        );

    }

    /* =====================================================
       GENERATE REPORT

       Only called when the report is requested.
    ===================================================== */

    function generateReport() {

        return JSON.stringify({

            title: "TEXT OVERRIDE LOADER DEBUG REPORT",

            generatedAt: new Date().toISOString(),

            configuration: {

                debugEnabled: SETTINGS.ENABLED,

                debugModeEnabled: isDebugModeEnabled(),

                loaderURL: data.loaderURL,

                repositoryRoot: data.repositoryRoot,

                overridesURL: data.overridesURL,

                originalPagePath: data.originalPagePath,

                normalizedPagePath: data.normalizedPagePath,

                currentPage: data.currentPage

            },

            loading: {

                startedAt: data.startedAt,

                completedAt: data.completedAt,

                status: data.status,

                stage: data.stage,

                httpStatus: data.httpStatus,

                httpStatusText: data.httpStatusText,

                responseURL: data.responseURL,

                responseContentType: data.responseContentType,

                fileSize: data.fileSize,

                jsonValid: data.jsonValid,

                jsonVersion: data.jsonVersion

            },

            overrides: {

                availablePages: data.availablePages,

                savedSelectorCount: data.savedSelectorCount,

                restoredCount: data.restoredSelectors.length,

                restoredSelectors: data.restoredSelectors,

                pendingCount: loaderState.pendingCount,

                missingSelectors: data.missingSelectors,

                invalidSelectors: data.invalidSelectors,

                failedSelectors: data.failedSelectors

            },

            errors: data.errors,

            warnings: data.warnings,

            events: data.events,

            finalState: loaderState

        }, null, 4);

    }

    /* =====================================================
       UPDATE STATUS ONLY
    ===================================================== */

    function updateStatus() {

        if (!isDebugModeEnabled()) return;

        if (!debugPanel || !debugPanel.isConnected) return;

        if (debugStatusElement) {

            debugStatusElement.textContent =

                `${data.status} | ` +

                `Restored: ${loaderState.restoredCount} | ` +

                `Waiting: ${loaderState.pendingCount} | ` +

                `Failed: ${loaderState.failedCount}`;

        }

    }

    /* =====================================================
       REFRESH COMPLETE REPORT
    ===================================================== */

    function refreshReport() {

        if (!isDebugModeEnabled()) return;

        if (!debugPanel || !debugPanel.isConnected) return;

        if (debugReportElement) {

            debugReportElement.value = generateReport();

        }

        updateStatus();

    }

    /* =====================================================
       ADD DEBUG EVENT
    ===================================================== */

    function addEvent(message, details = null) {

        data.events.push({

            time: new Date().toISOString(),

            message,

            details

        });

        updateStatus();

    }

    /* =====================================================
       ADD DEBUG ERROR
    ===================================================== */

    function addError(stage, error, details = null) {

        data.errors.push({

            time: new Date().toISOString(),

            stage,

            message: error?.message || String(error),

            stack: error?.stack || null,

            details

        });

        data.status = "Failed";

        data.stage = stage;

        console.error(
            "[TEXT OVERRIDE ERROR]",
            error
        );

        updateStatus();

    }

    /* =====================================================
       ADD DEBUG WARNING
    ===================================================== */

    function addWarning(message, details = null) {

        data.warnings.push({

            time: new Date().toISOString(),

            message,

            details

        });

        console.warn(
            "[TEXT OVERRIDE WARNING]",
            message,
            details ?? ""
        );

        updateStatus();

    }

    /* =====================================================
       CREATE DEBUG BUTTON
    ===================================================== */

    function createButton(label, background) {

        const button = document.createElement("button");

        button.type = "button";

        button.textContent = label;

        button.style.cssText = `
            padding: 9px 12px;
            background: ${background};
            color: white;
            border: none;
            border-radius: 5px;
            cursor: pointer;
            font-size: 12px;
            font-weight: bold;
        `;

        return button;

    }

    /* =====================================================
       REMOVE DEBUG PANEL

       Can always remove the panel, including when
       Debug Mode has just been switched OFF.
    ===================================================== */

    function removePanel() {

        const existing = document.getElementById(
            SETTINGS.PANEL_ID
        );

        if (existing) {

            existing.remove();

        }

        debugPanel = null;

        debugReportElement = null;

        debugStatusElement = null;

    }

    /* =====================================================
       CREATE DEBUG PANEL

       IMPORTANT:
       This function cannot display the panel unless
       administrator Debug Mode is currently ON.
    ===================================================== */

    function createPanel() {

        if (!isDebugModeEnabled()) {

            removePanel();

            return;

        }

        if (!document.body) {

            document.addEventListener(
                "DOMContentLoaded",
                () => {

                    if (isDebugModeEnabled()) {

                        createPanel();

                    }

                },
                { once: true }
            );

            return;

        }

        const existing = document.getElementById(
            SETTINGS.PANEL_ID
        );

        if (existing) {

            debugPanel = existing;

            debugReportElement =
                existing.querySelector("textarea");

            debugStatusElement =
                existing.querySelector("[data-debug-status]");

            refreshReport();

            return;

        }

        /* =============================================
           PANEL CONTAINER
        ============================================= */

        debugPanel = document.createElement("section");

        debugPanel.id = SETTINGS.PANEL_ID;

        debugPanel.style.cssText = `
            position: fixed;
            top: 12px;
            right: 12px;
            width: min(560px, calc(100vw - 24px));
            max-height: 85vh;
            z-index: 2147483647;
            display: flex;
            flex-direction: column;
            gap: 10px;
            padding: 15px;
            box-sizing: border-box;
            overflow: hidden;
            background: #171717;
            color: #ffffff;
            border: 2px solid #555555;
            border-radius: 9px;
            box-shadow: 0 5px 30px rgba(0,0,0,0.7);
            font-family: Arial, sans-serif;
            font-size: 13px;
        `;

        /* =============================================
           HEADING
        ============================================= */

        const heading = document.createElement("h2");

        heading.textContent = SETTINGS.TITLE;

        heading.style.cssText = `
            margin: 0;
            font-size: 18px;
            color: #ffffff;
        `;

        /* =============================================
           STATUS
        ============================================= */

        debugStatusElement = document.createElement("div");

        debugStatusElement.dataset.debugStatus = "true";

        debugStatusElement.style.cssText = `
            padding: 9px;
            background: #292929;
            border: 1px solid #555555;
            border-radius: 5px;
            color: #ffffff;
            overflow-wrap: anywhere;
        `;

        /* =============================================
           INSTRUCTIONS
        ============================================= */

        const instructions = document.createElement("div");

        instructions.textContent =
            "Refresh the report when you need the complete diagnostic information.";

        instructions.style.cssText = `
            color: #cccccc;
            line-height: 1.5;
        `;

        /* =============================================
           REPORT TEXTAREA
        ============================================= */

        debugReportElement = document.createElement("textarea");

        debugReportElement.readOnly = true;

        debugReportElement.spellcheck = false;

        debugReportElement.setAttribute(
            "aria-label",
            "Complete text override debug report"
        );

        debugReportElement.style.cssText = `
            width: 100%;
            min-height: 240px;
            max-height: 48vh;
            resize: vertical;
            box-sizing: border-box;
            padding: 10px;
            background: #080808;
            color: #e5e5e5;
            border: 1px solid #555555;
            border-radius: 5px;
            font-family: Consolas, monospace;
            font-size: 11px;
            line-height: 1.5;
            white-space: pre;
            overflow: auto;
            user-select: text;
        `;

        /* =============================================
           BUTTON CONTAINER
        ============================================= */

        const controls = document.createElement("div");

        controls.style.cssText = `
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            justify-content: flex-end;
        `;

        /* =============================================
           COPY REPORT
        ============================================= */

        const copyButton = createButton(
            "Copy Complete Report",
            "#2678db"
        );

        copyButton.addEventListener("click", async () => {

            if (!isDebugModeEnabled()) {

                removePanel();

                return;

            }

            const report = generateReport();

            debugReportElement.value = report;

            try {

                await navigator.clipboard.writeText(report);

                if (!isDebugModeEnabled()) {

                    removePanel();

                    return;

                }

                copyButton.textContent =
                    "Copied Successfully";

            } catch {

                if (!isDebugModeEnabled()) {

                    removePanel();

                    return;

                }

                debugReportElement.focus();

                debugReportElement.select();

                debugReportElement.setSelectionRange(
                    0,
                    debugReportElement.value.length
                );

                let copied = false;

                try {

                    copied = document.execCommand("copy");

                } catch {

                    copied = false;

                }

                copyButton.textContent = copied
                    ? "Copied Successfully"
                    : "Report Selected - Press Ctrl+C";

            }

        });

        /* =============================================
           SELECT REPORT
        ============================================= */

        const selectButton = createButton(
            "Select Report",
            "#555555"
        );

        selectButton.addEventListener("click", () => {

            if (!isDebugModeEnabled()) {

                removePanel();

                return;

            }

            refreshReport();

            debugReportElement.focus();

            debugReportElement.select();

            debugReportElement.setSelectionRange(
                0,
                debugReportElement.value.length
            );

        });

        /* =============================================
           REFRESH REPORT
        ============================================= */

        const refreshButton = createButton(
            "Refresh Report",
            "#555555"
        );

        refreshButton.addEventListener("click", () => {

            if (!isDebugModeEnabled()) {

                removePanel();

                return;

            }

            refreshReport();

            refreshButton.textContent = "Refreshed";

        });

        /* =============================================
           CLOSE PANEL
        ============================================= */

        const closeButton = createButton(
            "Close Panel",
            "#a83232"
        );

        closeButton.addEventListener("click", () => {

            removePanel();

        });

        /* =============================================
           ASSEMBLE PANEL
        ============================================= */

        controls.append(
            copyButton,
            selectButton,
            refreshButton,
            closeButton
        );

        debugPanel.append(
            heading,
            debugStatusElement,
            instructions,
            debugReportElement,
            controls
        );

        document.body.appendChild(debugPanel);

        refreshReport();

        addEvent("Debug panel displayed.");

    }

    /* =====================================================
       SET LOADER STATE
    ===================================================== */

    function setLoaderState(state) {

        loaderState = {

            ...loaderState,

            ...state

        };

        updateStatus();

    }

    /* =====================================================
       PUBLIC DEBUG API

       The API cannot force the panel open while
       Debug Mode is OFF.
    ===================================================== */

    window.TextOverrideDebug = Object.freeze({

        data,

        createPanel,

        removePanel,

        generateReport,

        update: updateStatus,

        refreshReport,

        addEvent,

        addError,

        addWarning,

        setLoaderState

    });

    /* =====================================================
       DEBUG MODE SYNCHRONIZATION

       ON:
       - Display the debug panel.

       OFF:
       - Immediately remove the debug panel.
    ===================================================== */

    window.addEventListener(
        "debugModeChanged",
        event => {

            const enabled =
                event?.detail?.enabled === true;

            if (
                enabled &&
                isDebugModeEnabled()
            ) {

                createPanel();

                addEvent(
                    "Administrator Debug Mode enabled."
                );

            } else {

                removePanel();

            }

        }
    );

    /* =====================================================
       INITIALIZATION

       Never automatically open the panel merely because
       this script has loaded.

       It only opens if Debug Mode is already ON.
    ===================================================== */

    if (isDebugModeEnabled()) {

        createPanel();

    }

    addEvent(
        "Separate text override debug script initialized."
    );

})();
