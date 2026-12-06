
"use strict";

/* =========================================================
   TEXT OVERRIDE LOADER

   RESPONSIBILITIES:
   - Resolve repository root relative to THIS loader.
   - Identify the current page relative to repository root.
   - Load that page's individual overrides.json file.
   - Restore saved text using original CSS selectors.
   - Preserve text-edit controls and pencil slots.
   - Support dynamically loaded content.
   - Display a copyable debug report.

   NO GITHUB API.
   NO GITHUB TOKEN.
   NO GITHUB FETCHING.
========================================================= */


/* =========================================================
   REPOSITORY PATH CONFIGURATION

   Loader location:

   Repository/
   |
   |-- ENCdata/
   |   |-- textedit/
   |
   |-- MainPortfolioWebsitePage/
       |-- js/
           |-- portfolio/
               |-- text-load.js

   Three folders above this loader is the repository root.
========================================================= */

const LOADER_URL = import.meta.url;

const REPOSITORY_ROOT = new URL(
    "../../../",
    LOADER_URL
);


/* =========================================================
   CONFIGURATION
========================================================= */

const DEBUG_ENABLED = true;

const MAX_WAIT_TIME = 15000;

const DEBUG_PANEL_ID = "textOverrideDebugPanel";

const TEXTEDIT_FOLDER = "ENCdata/textedit/";


/* =========================================================
   EVENTS
========================================================= */

const STORAGE_EVENT = "textOverridesLoaded";

const FAILURE_EVENT = "textOverridesLoadFailed";


/* =========================================================
   PAGE PATH STATE
========================================================= */

let currentPageKey = null;

let overridesURL = null;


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
   CALCULATE CURRENT PAGE KEY

   Example browser URL path:

   /ProjectsPage/Htmls/game-page/game-page.html

   Result:

   ProjectsPage/Htmls/game-page/game-page.html

   IMPORTANT:
   - Do not remove MainPortfolioWebsitePage.
   - Do not remove ProjectsPage.
   - Do not remove MyAccountPage.
   - Keep the complete repository-relative path.

   This must match the path used by the GitHub save controller.
========================================================= */

function getCurrentPageKey() {

    let pagePath = window.location.pathname;

    const repositoryPath =
        new URL(
            REPOSITORY_ROOT
        ).pathname;

    debugData.originalPagePath =
        pagePath;

    /*
       Remove the repository root from the browser URL.

       Example:

       Repository root:
       /BriceMcRae-Development-Portfolio/

       Browser page:
       /BriceMcRae-Development-Portfolio/ProjectsPage/Htmls/game-page/game-page.html

       Result:
       ProjectsPage/Htmls/game-page/game-page.html
    */

    if (
        pagePath.startsWith(repositoryPath)
    ) {

        pagePath = pagePath.slice(
            repositoryPath.length
        );

    } else {

        addDebugWarning(
            "The browser page URL does not begin with the calculated repository root.",
            {

                browserPath:
                    pagePath,

                repositoryPath

            }
        );

    }

    /*
       Decode URL characters.
    */

    try {

        pagePath =
            decodeURIComponent(pagePath);

    } catch (error) {

        addDebugWarning(
            "Could not decode the current page URL.",
            error.message
        );

    }

    /*
       Remove leading and trailing slashes.
    */

    pagePath = pagePath.replace(
        /^\/+|\/+$/g,
        ""
    );

    /*
       A page with no filename uses index.html.
    */

    if (!pagePath) {

        pagePath = "index.html";

    }

    debugData.normalizedPagePath =
        pagePath;

    debugData.currentPage =
        pagePath;

    addDebugEvent(
        "Current repository-relative page key calculated.",
        {

            originalPagePath:
                debugData.originalPagePath,

            repositoryRoot:
                repositoryPath,

            normalizedPagePath:
                pagePath,

            finalPageKey:
                pagePath

        }
    );

    return pagePath;

}


/* =========================================================
   CALCULATE PAGE-SPECIFIC JSON LOCATION

   Example:

   Page key:
   ProjectsPage/Htmls/game-page/game-page.html

   JSON location:

   ENCdata/textedit/
   ProjectsPage/Htmls/game-page/game-page.html/
   overrides.json

   This is relative to the repository root.
========================================================= */

function getOverridesFileURL(pageKey) {

    const encodedPagePath = pageKey
        .split("/")
        .map(segment => encodeURIComponent(segment))
        .join("/");

    const relativeFilePath =
        TEXTEDIT_FOLDER +
        encodedPagePath +
        "/overrides.json";

    return new URL(
        relativeFilePath,
        REPOSITORY_ROOT
    );

}


/* =========================================================
   INITIALIZE PAGE PATHS
========================================================= */

function initializePagePaths() {

    currentPageKey =
        getCurrentPageKey();

    overridesURL =
        getOverridesFileURL(
            currentPageKey
        );

    debugData.currentPage =
        currentPageKey;

    debugData.overridesURL =
        overridesURL.href;

    addDebugEvent(
        "Page-specific JSON file location calculated.",
        {

            repositoryRoot:
                REPOSITORY_ROOT.href,

            currentPage:
                currentPageKey,

            jsonFile:
                overridesURL.href

        }
    );

}


/* =========================================================
   DEBUG REPORT GENERATION
========================================================= */

function generateDebugReport() {

    return JSON.stringify({

        title: "TEXT OVERRIDE LOADER DEBUG REPORT",

        generatedAt:
            new Date().toISOString(),

        configuration: {

            debugEnabled:
                DEBUG_ENABLED,

            maxWaitTimeMilliseconds:
                MAX_WAIT_TIME,

            loaderURL:
                LOADER_URL,

            repositoryRoot:
                REPOSITORY_ROOT.href,

            textEditFolder:
                TEXTEDIT_FOLDER,

            overridesURL:
                overridesURL?.href ?? null,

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
            existing.querySelector("textarea");

        debugStatusElement =
            existing.querySelector("[data-debug-status]");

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
        "This report shows the repository root, page-specific JSON location, JSON loading, and text restoration. Copy it if anything fails.";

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

   Do not modify:
   - Pencil buttons
   - Text-edit slots
   - Text-edit editors
   - Inputs
   - Textareas
   - Script or style elements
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

           Add the restored text without replacing
           the target's existing child elements.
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

        } else if (failedOverrides.has(selector)) {

            /*
               Invalid selectors and restoration errors
               should not remain pending until timeout.
            */

            pendingOverrides.delete(selector);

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

        page:
            currentPageKey,

        restored:
            appliedOverrides.size,

        pending:
            pendingOverrides.size,

        failed:
            failedOverrides.size,

        source:
            overridesURL?.href ?? null,

        status:
            debugData.status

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

        page:
            currentPageKey,

        source:
            overridesURL?.href ?? null,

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

            debugData.invalidSelectors.push({

                selector,

                reason

            });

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

            if (
                pendingOverrides.size > 0 &&
                !loadCompleted
            ) {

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

            if (
                pendingOverrides.size > 0 &&
                !loadCompleted
            ) {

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

            version:
                data.version ?? null,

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
        currentPageKey;

    const pageOverrides =
        data.pages[pageKey];

    addDebugEvent(
        "Looking up current page in JSON.",
        {

            currentPageKey:
                pageKey,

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
            "The JSON file was loaded, but it does not contain the current page key.",
            {

                currentPage:
                    pageKey,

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
   LOAD PAGE-SPECIFIC LOCAL OVERRIDES.JSON
========================================================= */

async function loadTextOverrides() {

    if (loadStarted) {

        return;

    }

    loadStarted = true;

    debugData.startedAt =
        new Date().toISOString();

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
            "Starting local page-specific text override loading.",
            {

                loaderURL:
                    LOADER_URL,

                repositoryRoot:
                    REPOSITORY_ROOT.href,

                overridesURL:
                    overridesURL.href,

                currentPage:
                    currentPageKey

            }
        );


        /* =============================================
           REQUEST LOCAL JSON
        ============================================= */

        debugData.stage =
            "Requesting page-specific overrides.json";

        updateDebugPanel();

        const response = await fetch(
            overridesURL.href,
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
            "Local page-specific JSON HTTP response received.",
            {

                status:
                    response.status,

                statusText:
                    response.statusText,

                responseURL:
                    response.url,

                contentType:
                    debugData.responseContentType

            }
        );

        if (!response.ok) {

            throw new Error(
                "Could not load the current page's overrides.json.\n\n" +

                "HTTP status: " +
                response.status + "\n" +

                "HTTP status text: " +
                response.statusText + "\n\n" +

                "Repository root:\n" +
                REPOSITORY_ROOT.href + "\n\n" +

                "Current page key:\n" +
                currentPageKey + "\n\n" +

                "Expected JSON file:\n" +
                overridesURL.href + "\n\n" +

                "Check that the folder and overrides.json file exist."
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
                "The page-specific overrides.json file is empty."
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
                "The page-specific overrides.json file contains invalid JSON.\n\n" +
                error.message
            );

        }


        /* =============================================
           VALIDATE JSON
        ============================================= */

        validateOverridesJSON(data);


        /* =============================================
           IDENTIFY PAGE OVERRIDES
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

                        valueType:
                            typeof value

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
            pendingOverrides.size === 0
        ) {

            debugData.status =
                failedOverrides.size > 0
                    ? "Loaded with invalid overrides"
                    : "Loaded - No overrides";

            debugData.stage =
                "No restorable text overrides remain";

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

        if (
            pendingOverrides.size > 0 &&
            !loadCompleted
        ) {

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

                loaderURL:
                    LOADER_URL,

                repositoryRoot:
                    REPOSITORY_ROOT.href,

                currentPage:
                    currentPageKey,

                overridesURL:
                    overridesURL?.href ?? null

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

    /*
       Calculate the current page and its JSON location
       before attempting to load the file.
    */

    initializePagePaths();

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
