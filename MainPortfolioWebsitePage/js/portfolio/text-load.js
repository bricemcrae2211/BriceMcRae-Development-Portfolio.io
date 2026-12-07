
"use strict";

/* =========================================================
   TEXT OVERRIDE LOADER

   RESPONSIBILITIES:
   01. Resolve repository root relative to THIS loader.
   02. Identify the current page relative to repository root.
   03. Load that page's individual overrides.json file.
   04. Restore saved text using original CSS selectors.
   05. Preserve text-edit controls and pencil slots.
   06. Support dynamically loaded content.
   07. Communicate with separate debug script.

   NO GITHUB API.
   NO GITHUB TOKEN.
   NO GITHUB FETCHING.
   NO DEBUG PANEL CREATION.

   DEBUG HANDLED BY:
   text-load-debug.js

   IMPORTANT:
   This loader never opens the debug panel.
   It only sends diagnostic information.
========================================================= */


/* =========================================================
   DEBUG API
========================================================= */

const DEBUG = window.TextOverrideDebug;

if (!DEBUG) {

    throw new Error(
        "TextOverrideDebug is missing. Load text-load-debug.js before text-load.js."
    );

}

const debugData = DEBUG.data;

const addDebugEvent = DEBUG.addEvent;

const addDebugError = DEBUG.addError;

const addDebugWarning = DEBUG.addWarning;


/* =========================================================
   REPOSITORY PATH CONFIGURATION
========================================================= */

const LOADER_URL = import.meta.url;

const REPOSITORY_ROOT = new URL(
    "../../../",
    LOADER_URL
);


/* =========================================================
   CONFIGURATION
========================================================= */

const MAX_WAIT_TIME = 15000;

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

let observerFrame = null;


/* =========================================================
   UPDATE SEPARATE DEBUG SCRIPT

   This only updates diagnostic information.

   It does not display or open the debug panel.
========================================================= */

function updateDebugPanel() {

    DEBUG.setLoaderState({

        loadStarted,

        loadCompleted,

        pendingCount: pendingOverrides.size,

        restoredCount: appliedOverrides.size,

        failedCount: failedOverrides.size,

        observerRunning: mutationObserver !== null

    });

}


/* =========================================================
   CALCULATE CURRENT PAGE KEY
========================================================= */

function getCurrentPageKey() {

    let pagePath = window.location.pathname;

    const repositoryPath =
        new URL(REPOSITORY_ROOT).pathname;

    debugData.originalPagePath = pagePath;

    if (pagePath.startsWith(repositoryPath)) {

        pagePath = pagePath.slice(
            repositoryPath.length
        );

    } else {

        addDebugWarning(
            "The browser page URL does not begin with the calculated repository root.",
            {
                browserPath: pagePath,
                repositoryPath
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

    pagePath = pagePath.replace(
        /^\/+|\/+$/g,
        ""
    );

    if (!pagePath) {

        pagePath = "index.html";

    }

    debugData.normalizedPagePath = pagePath;

    debugData.currentPage = pagePath;

    return pagePath;

}


/* =========================================================
   CALCULATE PAGE-SPECIFIC JSON LOCATION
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

    currentPageKey = getCurrentPageKey();

    overridesURL = getOverridesFileURL(
        currentPageKey
    );

    debugData.loaderURL = LOADER_URL;

    debugData.repositoryRoot = REPOSITORY_ROOT.href;

    debugData.currentPage = currentPageKey;

    debugData.overridesURL = overridesURL.href;

    addDebugEvent(
        "Page-specific JSON file location calculated.",
        {
            loaderURL: LOADER_URL,
            repositoryRoot: REPOSITORY_ROOT.href,
            currentPage: currentPageKey,
            jsonFile: overridesURL.href
        }
    );

}


/* =========================================================
   FIND ORIGINAL TEXT NODE
========================================================= */

function findOriginalTextNode(target) {

    const walker = document.createTreeWalker(
        target,
        NodeFilter.SHOW_TEXT,
        {

            acceptNode(node) {

                const parent = node.parentElement;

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

        target = document.querySelector(selector);

    } catch (error) {

        const reason =
            "Invalid CSS selector: " + error.message;

        debugData.invalidSelectors.push({

            selector,

            reason: error.message

        });

        failedOverrides.set(selector, reason);

        debugData.failedSelectors.push({

            selector,

            reason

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

        const textNode = findOriginalTextNode(target);

        if (textNode) {

            textNode.textContent = newText;

            return true;

        }

        /*
           Preserve existing HTML and pencil slots.
           Never replace the target's child elements.
        */

        const restoredNode = document.createTextNode(
            newText
        );

        const slot = target.querySelector(
            "[data-text-edit-slot]"
        );

        if (
            slot &&
            slot.parentElement === target
        ) {

            slot.after(restoredNode);

        } else {

            target.appendChild(restoredNode);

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
   STOP CONTENT OBSERVER
========================================================= */

function stopContentObserver() {

    if (mutationObserver) {

        mutationObserver.disconnect();

        mutationObserver = null;

    }

    if (observerFrame !== null) {

        cancelAnimationFrame(observerFrame);

        observerFrame = null;

    }

    updateDebugPanel();

}


/* =========================================================
   CLEAR WAIT TIMEOUT
========================================================= */

function clearWaitTimeout() {

    if (waitTimeout === null) return;

    clearTimeout(waitTimeout);

    waitTimeout = null;

}


/* =========================================================
   DISPATCH LOADED EVENT
========================================================= */

function dispatchLoadedEvent() {

    const detail = {

        page: currentPageKey,

        restored: appliedOverrides.size,

        pending: pendingOverrides.size,

        failed: failedOverrides.size,

        source: overridesURL?.href ?? null,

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

        error: error?.message || String(error),

        stage,

        page: currentPageKey,

        source: overridesURL?.href ?? null,

        debugReport: DEBUG.generateReport()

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

    if (loadCompleted) return;

    loadCompleted = true;

    stopContentObserver();

    clearWaitTimeout();

    debugData.completedAt = new Date().toISOString();

    debugData.status =
        failedOverrides.size > 0
            ? "Completed with errors"
            : "Completed successfully";

    debugData.stage =
        "Text restoration completed";

    addDebugEvent(
        "Text restoration completed.",
        {
            restored: appliedOverrides.size,
            failed: failedOverrides.size,
            pending: pendingOverrides.size
        }
    );

    dispatchLoadedEvent();

    updateDebugPanel();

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

        const restored = restoreText(
            selector,
            newText
        );

        if (restored) {

            appliedOverrides.add(selector);

            pendingOverrides.delete(selector);

            debugData.restoredSelectors.push(selector);

        } else if (failedOverrides.has(selector)) {

            pendingOverrides.delete(selector);

        }

    }

    updateDebugPanel();

    if (pendingOverrides.size === 0) {

        finishRestoration();

    }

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

            const element = document.querySelector(selector);

            if (element) {

                reason =
                    "The element exists, but its text could not be restored.";

            }

        } catch (error) {

            reason =
                "Invalid CSS selector: " + error.message;

            debugData.invalidSelectors.push({

                selector,

                reason

            });

        }

        debugData.missingSelectors.push({

            selector,

            reason

        });

        failedOverrides.set(selector, reason);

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
   SCHEDULE CONTENT CHECK

   Groups multiple DOM changes into one check per frame.
========================================================= */

function schedulePendingOverrideCheck() {

    if (observerFrame !== null) return;

    observerFrame = requestAnimationFrame(() => {

        observerFrame = null;

        if (
            pendingOverrides.size > 0 &&
            !loadCompleted
        ) {

            applyPendingOverrides();

        }

    });

}


/* =========================================================
   WATCH DYNAMIC CONTENT
========================================================= */

function startContentObserver() {

    if (mutationObserver) return;

    mutationObserver = new MutationObserver(() => {

        if (
            pendingOverrides.size > 0 &&
            !loadCompleted
        ) {

            schedulePendingOverrideCheck();

        }

    });

    mutationObserver.observe(
        document.documentElement,
        {
            childList: true,
            subtree: true
        }
    );

    updateDebugPanel();

    waitTimeout = setTimeout(() => {

        if (
            pendingOverrides.size > 0 &&
            !loadCompleted
        ) {

            addDebugWarning(
                "Maximum wait time reached. Some saved selectors were never found.",
                {
                    waitTimeMilliseconds: MAX_WAIT_TIME,
                    pendingSelectors: Array.from(
                        pendingOverrides.keys()
                    )
                }
            );

            handleUnresolvedSelectors();

        }

    }, MAX_WAIT_TIME);

}


/* =========================================================
   VALIDATE JSON
========================================================= */

function validateOverridesJSON(data) {

    debugData.stage = "Validating JSON structure";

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

    debugData.jsonVersion = data.version ?? null;

    debugData.availablePages = Object.keys(data.pages);

    debugData.jsonValid = true;

    addDebugEvent(
        "JSON structure validated.",
        {
            version: data.version ?? null,
            availablePages: debugData.availablePages
        }
    );

}


/* =========================================================
   GET CURRENT PAGE OVERRIDES
========================================================= */

function getCurrentPageOverrides(data) {

    const pageKey = currentPageKey;

    const pageOverrides = data.pages[pageKey];

    addDebugEvent(
        "Current page override lookup completed.",
        {
            currentPageKey: pageKey,

            matchingKeyExists:
                Object.prototype.hasOwnProperty.call(
                    data.pages,
                    pageKey
                ),

            availablePages: Object.keys(data.pages)
        }
    );

    if (pageOverrides === undefined) {

        addDebugWarning(
            "The JSON file was loaded, but it does not contain the current page key.",
            {
                currentPage: pageKey,
                availablePages: Object.keys(data.pages)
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
            "Invalid page override structure for: " + pageKey
        );

    }

    return pageOverrides;

}


/* =========================================================
   LOAD PAGE-SPECIFIC LOCAL OVERRIDES.JSON
========================================================= */

async function loadTextOverrides() {

    if (loadStarted) return;

    loadStarted = true;

    debugData.startedAt = new Date().toISOString();

    debugData.status = "Loading";

    debugData.stage = "Starting local JSON request";

    updateDebugPanel();

    try {

        /* =============================================
           LOG CONFIGURATION
        ============================================= */

        addDebugEvent(
            "Starting local page-specific text override loading.",
            {
                loaderURL: LOADER_URL,
                repositoryRoot: REPOSITORY_ROOT.href,
                overridesURL: overridesURL.href,
                currentPage: currentPageKey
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

        debugData.httpStatus = response.status;

        debugData.httpStatusText = response.statusText;

        debugData.responseURL = response.url;

        debugData.responseContentType =
            response.headers.get("content-type");

        if (!response.ok) {

            throw new Error(
                "Could not load the current page's overrides.json.\n\n" +

                "HTTP status: " + response.status + "\n" +

                "HTTP status text: " + response.statusText + "\n\n" +

                "Repository root:\n" + REPOSITORY_ROOT.href + "\n\n" +

                "Current page key:\n" + currentPageKey + "\n\n" +

                "Expected JSON file:\n" + overridesURL.href + "\n\n" +

                "Check that the folder and overrides.json file exist."
            );

        }


        /* =============================================
           READ RESPONSE
        ============================================= */

        debugData.stage = "Reading JSON response";

        const responseText = await response.text();

        debugData.fileSize = responseText.length;

        if (!responseText.trim()) {

            throw new Error(
                "The page-specific overrides.json file is empty."
            );

        }


        /* =============================================
           PARSE JSON
        ============================================= */

        debugData.stage = "Parsing JSON";

        let data;

        try {

            data = JSON.parse(responseText);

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

        savedOverrides = getCurrentPageOverrides(data);


        /* =============================================
           PREPARE SELECTORS
        ============================================= */

        debugData.stage = "Preparing saved selectors";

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

                failedOverrides.set(selector, reason);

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

            pendingOverrides.set(selector, value);

        }

        debugData.savedSelectorCount =
            pendingOverrides.size + failedOverrides.size;

        addDebugEvent(
            "Saved selectors prepared.",
            {
                savedSelectorCount: debugData.savedSelectorCount,
                validSelectors: pendingOverrides.size,
                invalidValues: failedOverrides.size
            }
        );


        /* =============================================
           NO SAVED OVERRIDES
        ============================================= */

        if (pendingOverrides.size === 0) {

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

        debugData.stage = "Restoring saved text";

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
                    pendingSelectors: Array.from(
                        pendingOverrides.keys()
                    ),
                    maximumWaitMilliseconds: MAX_WAIT_TIME
                }
            );

        }

        updateDebugPanel();

    } catch (error) {

        stopContentObserver();

        clearWaitTimeout();

        debugData.completedAt = new Date().toISOString();

        debugData.status = "Loading failed";

        addDebugError(
            debugData.stage,
            error,
            {
                loaderURL: LOADER_URL,
                repositoryRoot: REPOSITORY_ROOT.href,
                currentPage: currentPageKey,
                overridesURL: overridesURL?.href ?? null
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

    initializePagePaths();

    updateDebugPanel();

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
