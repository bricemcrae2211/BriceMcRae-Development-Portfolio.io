
"use strict";

/* =========================================================
   PROJECT CARD DEBUG STATUS CONTROLLER

   FILE:
   MainPortfolioWebsitePage/js/project-card-debug-status.js

   DEFAULT STATUS: OFF

   RESPONSIBILITIES:

   01. Keep project-card debugging OFF by default.
   02. Share debug status between the portfolio and
       the separately loaded My Projects page.
   03. Hide project debug containers when OFF.
   04. Hide dynamically created debug information.
   05. Apply OFF status to newly created project groups.
   06. Keep project cards visible.
   07. Keep project JSON discovery running.
   08. Keep project information loading running.
   09. Keep project group creation running.
   10. Avoid repeated polling intervals.
   11. Avoid modifying project loading functionality.

   ========================================================= */

(function () {

    /* =========================================
       PREVENT DUPLICATE INITIALIZATION
       ========================================= */

    if (window.ProjectCardDebugStatus) {
        return;
    }

    /* =========================================
       SETTINGS
       ========================================= */

    const STORAGE_KEY = "projectCardDebugStatus";

    const STATUS_OFF = "OFF";
    const STATUS_ON = "ON";

    let currentStatus = STATUS_OFF;

    let observer = null;

    /* =========================================
       DEBUG ELEMENT SELECTORS

       These selectors target debug information
       only. Project cards and project groups
       are not targeted.
       ========================================= */

    const DEBUG_SELECTORS = [

        ".projectDebugContainer",
        ".project-debug-container",

        ".projectDebugSlot",
        ".project-debug-slot",

        ".projectDebugInformation",
        ".project-debug-information",

        ".projectDebugCard",
        ".project-debug-card",

        ".projectDebugPanel",
        ".project-debug-panel",

        ".projectDebugWindow",
        ".project-debug-window",

        "[data-project-debug]",
        "[data-debug-information]",

        "#debugWindow",
        "#debugPanel",
        "#debugInformation",

        "#jsonDebugPanel",
        "#jsonDebugOutput"

    ];

    const SELECTOR = DEBUG_SELECTORS.join(",");

    /* =========================================
       READ SAVED STATUS
       ========================================= */

    function readStatus() {

        try {

            const savedStatus =
                localStorage.getItem(STORAGE_KEY);

            if (savedStatus === STATUS_ON) {
                return STATUS_ON;
            }

        } catch (error) {

            console.warn(
                "Unable to read project debug status."
            );

        }

        return STATUS_OFF;

    }

    /* =========================================
       SAVE STATUS
       ========================================= */

    function saveStatus(status) {

        try {

            localStorage.setItem(
                STORAGE_KEY,
                status
            );

        } catch (error) {

            console.warn(
                "Unable to save project debug status."
            );

        }

    }

    /* =========================================
       HIDE DEBUG ELEMENT
       ========================================= */

    function hideDebugElement(element) {

        if (!element || element.nodeType !== 1) {
            return;
        }

        if (element.dataset.debugStatusOriginalDisplay === undefined) {

            element.dataset.debugStatusOriginalDisplay =
                element.style.display || "";

        }

        element.hidden = true;

        element.style.setProperty(
            "display",
            "none",
            "important"
        );

        element.setAttribute(
            "aria-hidden",
            "true"
        );

    }

    /* =========================================
       SHOW DEBUG ELEMENT
       ========================================= */

    function showDebugElement(element) {

        if (!element || element.nodeType !== 1) {
            return;
        }

        const originalDisplay =
            element.dataset.debugStatusOriginalDisplay;

        if (originalDisplay !== undefined) {

            element.style.display = originalDisplay;

            delete element.dataset.debugStatusOriginalDisplay;

        } else {

            element.style.removeProperty("display");

        }

        element.hidden = false;

        element.removeAttribute("aria-hidden");

    }

    /* =========================================
       FIND DEBUG ELEMENTS
       ========================================= */

    function processElement(element) {

        if (!element || element.nodeType !== 1) {
            return;
        }

        if (element.matches(SELECTOR)) {

            if (currentStatus === STATUS_OFF) {

                hideDebugElement(element);

            } else {

                showDebugElement(element);

            }

        }

        const children = element.querySelectorAll(SELECTOR);

        children.forEach(child => {

            if (currentStatus === STATUS_OFF) {

                hideDebugElement(child);

            } else {

                showDebugElement(child);

            }

        });

    }

    /* =========================================
       APPLY STATUS TO DOCUMENT
       ========================================= */

    function applyStatus() {

        if (!document.body) {
            return;
        }

        processElement(document.body);

    }

    /* =========================================
       ENABLE DEBUG
       ========================================= */

    function enable() {

        currentStatus = STATUS_ON;

        saveStatus(STATUS_ON);

        applyStatus();

        notifyOtherFrames();

        console.log(
            "PROJECT CARD DEBUG STATUS: ON"
        );

    }

    /* =========================================
       DISABLE DEBUG
       ========================================= */

    function disable() {

        currentStatus = STATUS_OFF;

        saveStatus(STATUS_OFF);

        applyStatus();

        notifyOtherFrames();

        console.log(
            "PROJECT CARD DEBUG STATUS: OFF"
        );

    }

    /* =========================================
       CHECK STATUS
       ========================================= */

    function isEnabled() {

        return currentStatus === STATUS_ON;

    }

    function isDisabled() {

        return currentStatus === STATUS_OFF;

    }

    function getStatus() {

        return currentStatus;

    }

    /* =========================================
       SEND STATUS TO OTHER FRAMES
       ========================================= */

    function notifyOtherFrames() {

        const message = {

            type: "PROJECT_CARD_DEBUG_STATUS",

            status: currentStatus

        };

        try {

            window.parent.postMessage(
                message,
                window.location.origin
            );

        } catch (error) {

            // Cross-frame communication is optional.

        }

        document.querySelectorAll("iframe").forEach(frame => {

            try {

                frame.contentWindow.postMessage(
                    message,
                    window.location.origin
                );

            } catch (error) {

                // Ignore inaccessible frames.

            }

        });

    }

    /* =========================================
       RECEIVE STATUS FROM OTHER PAGES
       ========================================= */

    function handleMessage(event) {

        if (event.origin !== window.location.origin) {
            return;
        }

        if (!event.data) {
            return;
        }

        if (
            event.data.type !==
            "PROJECT_CARD_DEBUG_STATUS"
        ) {
            return;
        }

        if (
            event.data.status !== STATUS_ON &&
            event.data.status !== STATUS_OFF
        ) {
            return;
        }

        currentStatus = event.data.status;

        saveStatus(currentStatus);

        applyStatus();

    }

    /* =========================================
       LISTEN FOR LOCAL STORAGE CHANGES
       ========================================= */

    function handleStorage(event) {

        if (event.key !== STORAGE_KEY) {
            return;
        }

        currentStatus =
            event.newValue === STATUS_ON
                ? STATUS_ON
                : STATUS_OFF;

        applyStatus();

    }

    /* =========================================
       WATCH NEWLY CREATED DEBUG ELEMENTS

       This supports dynamically created project
       groups and debug containers.

       It does not repeatedly poll the page.
       ========================================= */

    function startObserver() {

        if (observer || !document.body) {
            return;
        }

        observer = new MutationObserver(records => {

            if (currentStatus === STATUS_ON) {
                return;
            }

            records.forEach(record => {

                record.addedNodes.forEach(node => {

                    if (node.nodeType !== 1) {
                        return;
                    }

                    processElement(node);

                });

            });

        });

        observer.observe(document.body, {

            childList: true,

            subtree: true

        });

    }

    /* =========================================
       INITIALIZE
       ========================================= */

    function initialize() {

        currentStatus = readStatus();

        applyStatus();

        startObserver();

        console.log(
            "PROJECT CARD DEBUG STATUS INITIALIZED:",
            currentStatus
        );

    }

    /* =========================================
       PUBLIC CONTROLLER
       ========================================= */

    const controller = {

        initialize,

        enable,

        disable,

        isEnabled,

        isDisabled,

        getStatus,

        applyStatus

    };

    window.ProjectCardDebugStatus = controller;

    // Compatibility alias.
    window.DebugStatus = controller;

    /* =========================================
       EVENT LISTENERS
       ========================================= */

    window.addEventListener(
        "message",
        handleMessage
    );

    window.addEventListener(
        "storage",
        handleStorage
    );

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
