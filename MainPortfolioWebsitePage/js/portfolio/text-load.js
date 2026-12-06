
"use strict";

/* =========================================================
   TEXT OVERRIDE LOADER

   RESPONSIBILITIES:
   - Load ENCdata/textedit/overrides.json locally.
   - Resolve JSON location relative to THIS loader.
   - Identify the current page.
   - Match the JSON page key correctly.
   - Restore saved text using original CSS selectors.
   - Preserve text-edit pencil slots.
   - Support dynamically loaded content.
   - Display a copyable on-page debug report.
   - Explain why loading or restoration fails.

   NO GITHUB API.
   NO GITHUB TOKEN.
   NO REMOTE FETCHING.
========================================================= */


/* =========================================================
   FILE LOCATIONS

   Actual loader location:

   Repository/
   |
   |-- ENCdata/
   |   |-- textedit/
   |       |-- overrides.json
   |
   |-- MainPortfolioWebsitePage/
       |-- js/
           |-- portfolio/
               |-- text-load.js

   The loader is three folders below repository root.
========================================================= */

const LOADER_URL = import.meta.url;

const REPOSITORY_ROOT = new URL(
    "../../../",
    LOADER_URL
);

const OVERRIDES_URL = new URL(
    "ENCdata/textedit/overrides.json",
    REPOSITORY_ROOT
);


/* =========================================================
   CONFIGURATION
========================================================= */

const DEBUG_ENABLED = true;

const MAX_WAIT_TIME = 15000;

const DEBUG_PANEL_ID = "textOverrideDebugPanel";

const WEBSITE_FOLDER = "MainPortfolioWebsitePage/";


/* =========================================================
   EVENTS
========================================================= */

const STORAGE_EVENT = "textOverridesLoaded";

const FAILURE_EVENT = "textOverridesLoadFailed";


/* =========================================================
   LOADER STATE
========================================================= */

let savedOverrides = {};

let pendingOverrides = new Map();

let appliedOverrides = new Set();

let failedOverrides = new Map();

let mutationObserver = null;

let loadStarted = false;

let loadCompleted = false;

let waitTimeout = null;

let debugPanel = null;

let debugReportElement = null;

let debugStatusElement = null;


/* =========================================================
   DEBUG DATA
========================================================= */

const debugData = {

    startedAt: null,

    completedAt: null,

    status: "Not started",

    stage: "Waiting for initialization",

    loaderURL: LOADER_URL,

    repositoryRoot: REPOSITORY_ROOT.href,

    overridesURL: OVERRIDES_URL.href,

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


/* =========================================================
   DEBUG EVENT
========================================================= */

function addDebugEvent(message, details = null) {

    debugData.events.push({

        time: new Date().toISOString(),

        message,

        details

    });

    console.log(
        "[TEXT OVERRIDE DEBUG]",
        message,
        details ?? ""
    );

    updateDebugPanel();

}


/* =========================================================
   DEBUG ERROR
========================================================= */

function addDebugError(stage, error, details = null) {

    const entry = {

        time: new Date().toISOString(),

        stage,

        message:
            error?.message ||
            String(error),

        stack:
            error?.stack ||
            null,

        details

    };

    debugData.errors.push(entry);

    debugData.status = "Failed";

    debugData.stage = stage;

    console.error(
        "[TEXT OVERRIDE ERROR]",
        entry
    );

    updateDebugPanel();

}


/* =========================================================
   DEBUG WARNING
========================================================= */

function addDebugWarning(message, details = null) {

    debugData.warnings.push({

        time: new Date().toISOString(),

        message,

        details

    });

    console.warn(
        "[TEXT OVERRIDE WARNING]",
        message,
        details ?? ""
    );

    updateDebugPanel();

}


/* =========================================================
   GET CURRENT PAGE KEY

   IMPORTANT:

   Browser URL:
   MainPortfolioWebsitePage/Htmls/portfolio/portfolio.html

   JSON key:
   Htmls/portfolio/portfolio.html

   Remove MainPortfolioWebsitePage/ so the page key
   matches the existing overrides.json structure.
========================================================= */

function getCurrentPageKey() {

    let pagePath = window.location.pathname;

    const rootPath =
        REPOSITORY_ROOT.pathname;

    debugData.originalPagePath =
        pagePath;

    if (pagePath.startsWith(rootPath)) {

        pagePath = pagePath.slice(
            rootPath.length
        );

    } else {

        addDebugWarning(
            "The current page URL does not begin with the calculated repository root.",
            {

                pagePath,

                rootPath

            }
        );

    }

    try {

        pagePath = decodeURIComponent(pagePath);

    } catch (error) {

        addDebugWarning(
            "Could not decode the current page URL.",
            error.message
        );

    }

    pagePath = pagePath.replace(/^\/+/, "");

    /*
       REMOVE WEBSITE SOURCE FOLDER.

       Before:
       MainPortfolioWebsitePage/Htmls/portfolio/portfolio.html

       After:
       Htmls/portfolio/portfolio.html
    */

    if (pagePath.startsWith(WEBSITE_FOLDER)) {

        pagePath = pagePath.slice(
            WEBSITE_FOLDER.length
        );

    }

    debugData.normalizedPagePath =
        pagePath;

    debugData.currentPage =
        pagePath || "index.html";

    addDebugEvent(
        "Current page key calculated.",
        {

            originalPagePath:
                debugData.originalPagePath,

            normalizedPagePath:
                debugData.normalizedPagePath,

            finalPageKey:
                debugData.currentPage

        }
    );

    return debugData.currentPage;

}


/* =========================================================
   DEBUG REPORT GENERATION
========================================================= */

function generateDebugReport() {

    return JSON.stringify({

        title: "TEXT OVERRIDE LOADER DEBUG REPORT",

        generatedAt: new Date().toISOString(),

        configuration: {

            debugEnabled: DEBUG_ENABLED,

            maxWaitTimeMilliseconds:
                MAX_WAIT_TIME,

            loaderURL: LOADER_URL,

            repositoryRoot:
                REPOSITORY_ROOT.href,

            overridesURL:
                OVERRIDES_URL.href,

            websiteFolderRemoved:
                WEBSITE_FOLDER,

            originalPagePath:
                debugData.originalPagePath,

            normalizedPagePath:
                debugData.normalizedPagePath,

            currentPage:
                debugData.currentPage

        },

        loading: {

            startedAt:
                debugData.startedAt,

            completedAt:
                debugData.completedAt,

            status:
                debugData.status,

            stage:
                debugData.stage,

            httpStatus:
                debugData.httpStatus,

            httpStatusText:
                debugData.httpStatusText,

            responseURL:
                debugData.responseURL,

            responseContentType:
                debugData.responseContentType,

            fileSize:
                debugData.fileSize,

            jsonValid:
                debugData.jsonValid,

            jsonVersion:
                debugData.jsonVersion

        },

        overrides: {

            availablePages:
                debugData.availablePages,

            savedSelectorCount:
                debugData.savedSelectorCount,

            restoredCount:
                debugData.restoredSelectors.length,

            restoredSelectors:
                debugData.restoredSelectors,

            pendingCount:
                pendingOverrides.size,

            missingSelectors:
                debugData.missingSelectors,

            invalidSelectors:
                debugData.invalidSelectors,

            failedSelectors:
                debugData.failedSelectors

        },

        errors:
            debugData.errors,

        warnings:
            debugData.warnings,

        events:
            debugData.events,

        finalState: {

            loadStarted,

            loadCompleted,

            pendingCount:
                pendingOverrides.size,

            restoredCount:
                appliedOverrides.size,

            failedCount:
                failedOverrides.size,

            observerRunning:
                mutationObserver !== null

        }

    }, null, 4);

}


/* =========================================================
   UPDATE DEBUG PANEL
========================================================= */

function updateDebugPanel() {

    if (!DEBUG_ENABLED) {

        return;

    }

    if (
        !debugPanel ||
        !debugPanel.isConnected
    ) {

        return;

    }

    if (debugStatusElement) {

        debugStatusElement.textContent =

            `${debugData.status} | ` +

            `Restored: ${appliedOverrides.size} | ` +

            `Waiting: ${pendingOverrides.size} | ` +

            `Failed: ${failedOverrides.size}`;

    }

    if (debugReportElement) {

        debugReportElement.value =
            generateDebugReport();

    }

}


/* =========================================================
   DEBUG BUTTON
========================================================= */

function createDebugButton(label, background) {

    const button =
        document.createElement("button");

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


/* =========================================================
   CREATE DEBUG PANEL
========================================================= */

function createDebugPanel() {

    if (!DEBUG_ENABLED) {

        return;

    }

    const existing =
        document.getElementById(
            DEBUG_PANEL_ID
        );

    if (existing) {

        debugPanel = existing;

        debugReportElement =
            existing.querySelector(
                "textarea"
            );

        debugStatusElement =
            existing.querySelector(
                "[data-debug-status]"
            );

        return;

    }

    debugPanel =
        document.createElement("section");

    debugPanel.id =
        DEBUG_PANEL_ID;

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

    const heading =
        document.createElement("h2");

    heading.textContent =
        "Text Override Loader Debug";

    heading.style.cssText = `
        margin: 0;
        font-size: 18px;
        color: #ffffff;
    `;

    debugStatusElement =
        document.createElement("div");

    debugStatusElement.dataset.debugStatus =
        "true";

    debugStatusElement.style.cssText = `
        padding: 9px;
        background: #292929;
        border: 1px solid #555555;
        border-radius: 5px;
        color: #ffffff;
        overflow-wrap: anywhere;
    `;

    const instructions =
        document.createElement("div");

    instructions.textContent =
        "This report shows the complete JSON loading and text restoration process. Copy it if anything fails.";

    instructions.style.cssText = `
        color: #cccccc;
        line-height: 1.5;
    `;

    debugReportElement =
        document.createElement("textarea");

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

    const controls =
        document.createElement("div");

    controls.style.cssText = `
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        justify-content: flex-end;
    `;

    const copyButton =
        createDebugButton(
            "Copy Complete Report",
            "#2678db"
        );

    copyButton.addEventListener(
        "click",
        async () => {

            const report =
                generateDebugReport();

            try {

                await navigator.clipboard.writeText(
                    report
                );

                copyButton.textContent =
                    "Copied Successfully";

            } catch (error) {

                debugReportElement.value =
                    report;

                debugReportElement.focus();

                debugReportElement.select();

                debugReportElement.setSelectionRange(
                    0,
                    debugReportElement.value.length
                );

                let copied = false;

                try {

                    copied =
                        document.execCommand("copy");

                } catch (copyError) {

                    copied = false;

                }

                copyButton.textContent =
                    copied
                        ? "Copied Successfully"
                        : "Report Selected - Press Ctrl+C";

            }

        }
    );

    const selectButton =
        createDebugButton(
            "Select Report",
            "#555555"
        );

    selectButton.addEventListener(
        "click",
        () => {

            debugReportElement.focus();

            debugReportElement.select();

            debugReportElement.setSelectionRange(
                0,
                debugReportElement.value.length
            );

        }
    );

    const refreshButton =
        createDebugButton(
            "Refresh Report",
            "#555555"
        );

    refreshButton.addEventListener(
        "click",
        () => {

            updateDebugPanel();

            refreshButton.textContent =
                "Refreshed";

        }
    );

    const closeButton =
        createDebugButton(
            "Close Panel",
            "#a83232"
        );

    closeButton.addEventListener(
        "click",
        () => {

            debugPanel.remove();

        }
    );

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

    document.body.appendChild(
        debugPanel
    );

    updateDebugPanel();

}


/* =========================================================
   FIND ORIGINAL TEXT NODE
========================================================= */

function findOriginalTextNode(target) {

    const walker =
        document.createTreeWalker(
            target,
            NodeFilter.SHOW_TEXT,
            {

                acceptNode(node) {

                    const parent =
                        node.parentElement;

                    if (!parent) {

                        return NodeFilter.FILTER_REJECT;

                    }

                    if (!node.textContent.trim()) {

                        return NodeFilter.FILTER_REJECT;

                    }

                    if (
                        parent.closest(
                            "[data-text-edit-control], " +
                            "[data-text-edit-slot], " +
                            "[data-text-edit-editor], " +
                            "[data-text-editor], " +
                            "script, style, textarea, input, " +
                            "[contenteditable='true']"
                        )
                    ) {

                        return NodeFilter.FILTER_REJECT;

                    }

                    return NodeFilter.FILTER_ACCEPT;

                }

            }
        );

    return walker.nextNode();

}


/* =========================================================
   RESTORE TEXT
========================================================= */

function restoreText(selector, newText) {

    let target;

    try {

        target =
            document.querySelector(selector);

    } catch (error) {

        debugData.invalidSelectors.push({

            selector,

            reason: error.message

        });

        failedOverrides.set(
            selector,
            "Invalid CSS selector: " + error.message
        );

        debugData.failedSelectors.push({

            selector,

            reason: error.message

        });

        addDebugError(
            "CSS selector validation",
            error,
            { selector }
        );

        return false;

    }

    if (!target) {

        return false;

    }

    try {

        const textNode =
            findOriginalTextNode(target);

        if (textNode) {

            textNode.textContent =
                newText;

            return true;

        }

        /*
           Preserve existing HTML and pencil slots.
        */

        const restoredNode =
            document.createTextNode(
                newText
            );

        const slot =
            target.querySelector(
                "[data-text-edit-slot]"
            );

        if (
            slot &&
            slot.parentElement === target
        ) {

            slot.after(restoredNode);

        } else {

            target.appendChild(
                restoredNode
            );

        }

        return true;

    } catch (error) {

        failedOverrides.set(
            selector,
            error.message
        );

        debugData.failedSelectors.push({

            selector,

            reason: error.message

        });

        addDebugError(
            "Text restoration",
            error,
            { selector }
        );

        return false;

    }

}


/* =========================================================
   APPLY PENDING OVERRIDES
========================================================= */

function applyPendingOverrides() {

    if (pendingOverrides.size === 0) {

        finishRestoration();

        return;

    }

    for (
        const [selector, newText]
        of Array.from(pendingOverrides)
    ) {

        if (appliedOverrides.has(selector)) {

            pendingOverrides.delete(selector);

            continue;

        }

        if (failedOverrides.has(selector)) {

            pendingOverrides.delete(selector);

            continue;

        }

        const restored =
            restoreText(
                selector,
                newText
            );

        if (restored) {

            appliedOverrides.add(selector);

            pendingOverrides.delete(selector);

            debugData.restoredSelectors.push(
                selector
            );

            addDebugEvent(
                "Text successfully restored.",
                {

                    selector,

                    restoredText: newText

                }
            );

        }

    }

    updateDebugPanel();

    if (pendingOverrides.size === 0) {

        finishRestoration();

    }

}


/* =========================================================
   STOP CONTENT OBSERVER
========================================================= */

function stopContentObserver() {

    if (!mutationObserver) {

        return;

    }

    mutationObserver.disconnect();

    mutationObserver = null;

    addDebugEvent(
        "Dynamic content observer stopped."
    );

}


/* =========================================================
   CLEAR WAIT TIMEOUT
========================================================= */

function clearWaitTimeout() {

    if (waitTimeout === null) {

        return;

    }

    clearTimeout(waitTimeout);

    waitTimeout = null;

}


/* =========================================================
   DISPATCH LOADED EVENT
========================================================= */

function dispatchLoadedEvent() {

    const detail = {

        page: getCurrentPageKey(),

        restored: appliedOverrides.size,

        pending: pendingOverrides.size,

        failed: failedOverrides.size,

        source: OVERRIDES_URL.href,

        status: debugData.status

    };

    window.dispatchEvent(
        new CustomEvent(
            STORAGE_EVENT,
            { detail }
        )
    );

    addDebugEvent(
        "textOverridesLoaded event dispatched.",
        detail
    );

}


/* =========================================================
   DISPATCH FAILURE EVENT
========================================================= */

function dispatchFailureEvent(error, stage) {

    const detail = {

        error:
            error?.message ||
            String(error),

        stage,

        page: getCurrentPageKey(),

        source: OVERRIDES_URL.href,

        debugReport:
            generateDebugReport()

    };

    window.dispatchEvent(
        new CustomEvent(
            FAILURE_EVENT,
            { detail }
        )
    );

    addDebugEvent(
        "textOverridesLoadFailed event dispatched.",
        detail
    );

}


/* =========================================================
   FINISH RESTORATION
========================================================= */

function finishRestoration() {

    if (loadCompleted) {

        return;

    }

    loadCompleted = true;

    stopContentObserver();

    clearWaitTimeout();

    debugData.completedAt =
        new Date().toISOString();

    debugData.status =
        failedOverrides.size > 0
            ? "Completed with errors"
            : "Completed successfully";

    debugData.stage =
        "Text restoration completed";

    addDebugEvent(
        "All available text overrides have been processed.",
        {

            restored:
                appliedOverrides.size,

            failed:
                failedOverrides.size,

            pending:
                pendingOverrides.size

        }
    );

    dispatchLoadedEvent();

    updateDebugPanel();

}


/* =========================================================
   HANDLE UNRESOLVED SELECTORS
========================================================= */

function handleUnresolvedSelectors() {

    if (pendingOverrides.size === 0) {

        finishRestoration();

        return;

    }

    for (const [selector] of pendingOverrides) {

        let reason =
            "The element matching this selector was not found.";

        try {

            const element =
                document.querySelector(selector);

            if (element) {

                reason =
                    "The element exists, but its text could not be restored.";

            }

        } catch (error) {

            reason =
                "Invalid CSS selector: " +
                error.message;

        }

        debugData.missingSelectors.push({

            selector,

            reason

        });

        failedOverrides.set(
            selector,
            reason
        );

        debugData.failedSelectors.push({

            selector,

            reason

        });

        addDebugWarning(
            "Saved text could not be restored.",
            {

                selector,

                reason

            }
        );

    }

    pendingOverrides.clear();

    finishRestoration();

}


/* =========================================================
   WATCH DYNAMIC CONTENT
========================================================= */

function startContentObserver() {

    if (mutationObserver) {

        return;

    }

    mutationObserver =
        new MutationObserver(() => {

            if (pendingOverrides.size > 0) {

                applyPendingOverrides();

            }

        });

    mutationObserver.observe(
        document.documentElement,
        {

            childList: true,

            subtree: true

        }
    );

    addDebugEvent(
        "Dynamic content observer started."
    );

    waitTimeout = setTimeout(
        () => {

            if (pendingOverrides.size > 0) {

                addDebugWarning(
                    "Maximum wait time reached. Some saved selectors were never found.",
                    {

                        waitTimeMilliseconds:
                            MAX_WAIT_TIME,

                        pendingSelectors:
                            Array.from(
                                pendingOverrides.keys()
                            )

                    }
                );

                handleUnresolvedSelectors();

            }

        },
        MAX_WAIT_TIME
    );

}


/* =========================================================
   VALIDATE JSON
========================================================= */

function validateOverridesJSON(data) {

    debugData.stage =
        "Validating JSON structure";

    if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data)
    ) {

        throw new Error(
            "The JSON root must be an object."
        );

    }

    if (
        !data.pages ||
        typeof data.pages !== "object" ||
        Array.isArray(data.pages)
    ) {

        throw new Error(
            'Invalid JSON structure. Expected an object named "pages".'
        );

    }

    debugData.jsonVersion =
        data.version ?? null;

    debugData.availablePages =
        Object.keys(data.pages);

    debugData.jsonValid = true;

    addDebugEvent(
        "JSON structure validated.",
        {

            version: data.version ?? null,

            availablePages:
                debugData.availablePages

        }
    );

}


/* =========================================================
   GET CURRENT PAGE OVERRIDES
========================================================= */

function getCurrentPageOverrides(data) {

    const pageKey =
        getCurrentPageKey();

    const pageOverrides =
        data.pages[pageKey];

    addDebugEvent(
        "Looking up current page in JSON.",
        {

            currentPageKey: pageKey,

            matchingKeyExists:
                Object.prototype.hasOwnProperty.call(
                    data.pages,
                    pageKey
                ),

            availablePages:
                Object.keys(data.pages)

        }
    );

    if (pageOverrides === undefined) {

        addDebugWarning(
            "No saved overrides exist for the current page.",
            {

                currentPage: pageKey,

                availablePages:
                    Object.keys(data.pages)

            }
        );

        return {};

    }

    if (
        !pageOverrides ||
        typeof pageOverrides !== "object" ||
        Array.isArray(pageOverrides)
    ) {

        throw new Error(
            "Invalid page override structure for: " +
            pageKey
        );

    }

    return pageOverrides;

}


/* =========================================================
   LOAD LOCAL OVERRIDES.JSON
========================================================= */

async function loadTextOverrides() {

    if (loadStarted) {

        return;

    }

    loadStarted = true;

    debugData.startedAt =
        new Date().toISOString();

    debugData.currentPage =
        getCurrentPageKey();

    debugData.status =
        "Loading";

    debugData.stage =
        "Starting local JSON request";

    createDebugPanel();

    updateDebugPanel();

    try {

        /* =============================================
           LOG CONFIGURATION
        ============================================= */

        addDebugEvent(
            "Starting local text override loading.",
            {

                loaderURL: LOADER_URL,

                repositoryRoot:
                    REPOSITORY_ROOT.href,

                overridesURL:
                    OVERRIDES_URL.href,

                currentPage:
                    debugData.currentPage

            }
        );


        /* =============================================
           FETCH LOCAL JSON
        ============================================= */

        debugData.stage =
            "Requesting local overrides.json";

        updateDebugPanel();

        const response = await fetch(
            OVERRIDES_URL.href,
            {

                method: "GET",

                cache: "no-store",

                credentials: "same-origin"

            }
        );

        debugData.httpStatus =
            response.status;

        debugData.httpStatusText =
            response.statusText;

        debugData.responseURL =
            response.url;

        debugData.responseContentType =
            response.headers.get("content-type");

        addDebugEvent(
            "Local JSON HTTP response received.",
            {

                status: response.status,

                statusText: response.statusText,

                responseURL: response.url,

                contentType:
                    debugData.responseContentType

            }
        );

        if (!response.ok) {

            throw new Error(
                "Could not load local overrides.json.\n\n" +

                "HTTP status: " +
                response.status + "\n" +

                "HTTP status text: " +
                response.statusText + "\n\n" +

                "Requested location:\n" +
                OVERRIDES_URL.href + "\n\n" +

                "Check the file path, filename, and local server root."
            );

        }


        /* =============================================
           READ RESPONSE
        ============================================= */

        debugData.stage =
            "Reading JSON response";

        const responseText =
            await response.text();

        debugData.fileSize =
            responseText.length;

        addDebugEvent(
            "JSON response downloaded.",
            {

                characters:
                    responseText.length,

                contentType:
                    debugData.responseContentType

            }
        );

        if (!responseText.trim()) {

            throw new Error(
                "overrides.json is empty. The file was reached, but contains no JSON data."
            );

        }


        /* =============================================
           PARSE JSON
        ============================================= */

        debugData.stage =
            "Parsing JSON";

        let data;

        try {

            data =
                JSON.parse(responseText);

        } catch (error) {

            throw new Error(
                "overrides.json was downloaded, but its JSON syntax is invalid.\n\n" +
                error.message
            );

        }


        /* =============================================
           VALIDATE JSON
        ============================================= */

        validateOverridesJSON(data);


        /* =============================================
           IDENTIFY PAGE
        ============================================= */

        savedOverrides =
            getCurrentPageOverrides(data);


        /* =============================================
           PREPARE SELECTORS
        ============================================= */

        debugData.stage =
            "Preparing saved selectors";

        pendingOverrides.clear();

        appliedOverrides.clear();

        failedOverrides.clear();

        debugData.restoredSelectors = [];

        debugData.missingSelectors = [];

        debugData.invalidSelectors = [];

        debugData.failedSelectors = [];

        for (
            const [selector, value]
            of Object.entries(savedOverrides)
        ) {

            if (
                typeof selector !== "string" ||
                !selector.trim()
            ) {

                addDebugWarning(
                    "An empty or invalid selector was found in the JSON.",
                    { selector }
                );

                continue;

            }

            if (typeof value !== "string") {

                const reason =
                    "Saved override value is not a string.";

                failedOverrides.set(
                    selector,
                    reason
                );

                debugData.failedSelectors.push({

                    selector,

                    reason

                });

                addDebugWarning(
                    reason,
                    {

                        selector,

                        valueType: typeof value

                    }
                );

                continue;

            }

            pendingOverrides.set(
                selector,
                value
            );

        }

        debugData.savedSelectorCount =
            pendingOverrides.size +
            failedOverrides.size;

        addDebugEvent(
            "Saved selectors prepared.",
            {

                savedSelectorCount:
                    debugData.savedSelectorCount,

                validSelectors:
                    pendingOverrides.size,

                invalidValues:
                    failedOverrides.size

            }
        );


        /* =============================================
           NO SAVED OVERRIDES
        ============================================= */

        if (
            pendingOverrides.size === 0 &&
            failedOverrides.size === 0
        ) {

            debugData.status =
                "Loaded - No overrides";

            debugData.stage =
                "No saved text exists for this page";

            finishRestoration();

            return;

        }


        /* =============================================
           WATCH DYNAMIC CONTENT
        ============================================= */

        startContentObserver();


        /* =============================================
           RESTORE EXISTING CONTENT
        ============================================= */

        debugData.stage =
            "Restoring saved text";

        applyPendingOverrides();


        /* =============================================
           REPORT WAITING SELECTORS
        ============================================= */

        if (pendingOverrides.size > 0) {

            addDebugWarning(
                "Some saved selectors have not appeared yet. Waiting for dynamically loaded content.",
                {

                    pendingSelectors:
                        Array.from(
                            pendingOverrides.keys()
                        ),

                    maximumWaitMilliseconds:
                        MAX_WAIT_TIME

                }
            );

        }

        updateDebugPanel();

    } catch (error) {

        stopContentObserver();

        clearWaitTimeout();

        debugData.completedAt =
            new Date().toISOString();

        debugData.status =
            "Loading failed";

        addDebugError(
            debugData.stage,
            error,
            {

                loaderURL: LOADER_URL,

                repositoryRoot:
                    REPOSITORY_ROOT.href,

                overridesURL:
                    OVERRIDES_URL.href

            }
        );

        dispatchFailureEvent(
            error,
            debugData.stage
        );

        updateDebugPanel();

    }

}


/* =========================================================
   INITIALIZE
========================================================= */

function initialize() {

    addDebugEvent(
        "Text override loader initialized."
    );

    loadTextOverrides();

}


/* =========================================================
   START
========================================================= */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initialize,
        {

            once: true

        }
    );

} else {

    initialize();

}
