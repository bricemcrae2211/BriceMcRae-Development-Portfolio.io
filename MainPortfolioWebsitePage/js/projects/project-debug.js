
"use strict";

/* =========================================================
   PROJECT DEBUG — EXISTING DEBUG SLOT FILLER

   RESPONSIBILITIES:
   01. Find existing project slots.
   02. Find existing projectDebugSlot iframes.
   03. Fill existing debug iframes.
   04. Display FOUND.
   05. Display CARD NUMBER.
   06. Find matching discovered JSON files.
   07. Fetch complete JSON responses.
   08. Parse complete JSON.
   09. Display every JSON property and value.
   10. Display nested objects and arrays.
   11. Display filename and URL.
   12. Display detailed errors.
   13. Mark existing debug slots FILLED.
   14. KEEP DEBUG IFRAME AT 500PX MAXIMUM.
   15. SCROLL INTERNALLY WHEN CONTENT EXCEEDS 500PX.

   DOES NOT:
   - Create project groups.
   - Create debug containers.
   - Create debug iframes.
   - Modify project-slot-maker.js.
   - Load project cards.
   - Modify project-loader.js.
   - Resize project-card iframes.
   - Automatically resize debug iframes.

   SLOT OWNERSHIP:

   project-slot-maker.js:
       Creates existing debug iframe.

   project-debug-card-loader.js:
       Fills existing debug iframe.
       Keeps iframe at 500px maximum.
       Enables internal scrolling.
========================================================= */

(() => {

    /* =====================================================
       CONFIGURATION
    ===================================================== */

    const CONFIG = Object.freeze({

        containerId: "projectCardsContainer",

        discoveryCheckInterval: 100,

        discoveryTimeout: 30000,

        jsonTimeout: 15000,

        cache: "no-store",

        maximumHeight: 500,

        minimumHeight: 100

    });

    /* =====================================================
       STATE
    ===================================================== */

    const processedFrames = new WeakSet();

    const reports = new WeakMap();

    let initialized = false;

    /* =====================================================
       INITIALIZE EXISTING DEBUG IFRAME

       NEVER creates another iframe.
       NEVER allows iframe height above 500px.
    ===================================================== */

    function initializeDebugFrame(frame, cardNumber) {

        if (!frame) {
            throw new Error("Existing debug iframe is missing.");
        }

        if (!frame.classList.contains("projectDebugSlot")) {
            throw new Error(
                "Existing iframe does not have projectDebugSlot."
            );
        }

        const doc = frame.contentDocument;

        if (!doc) {
            throw new Error(
                "Cannot access existing debug iframe document."
            );
        }

        doc.open();

        doc.write(`<!DOCTYPE html>
<html lang="en">
<head>

<meta charset="UTF-8">

<meta name="viewport" content="width=device-width, initial-scale=1.0">

<title>Project Debug ${cardNumber}</title>

<style>

* {
    box-sizing: border-box;
}

/* =====================================
   IFRAME DOCUMENT

   The document is limited to 500px.
   Vertical scrolling is enabled.
===================================== */

html {
    display: block;
    width: 100%;
    height: 100%;
    min-height: 0;
    max-height: 500px;
    margin: 0;
    padding: 0;
    overflow-x: hidden;
    overflow-y: auto;
}

body {
    display: block;
    width: 100%;
    min-height: 100px;
    height: auto;
    margin: 0;
    padding: 0;
    background: #050505;
    color: #00ff66;
    font-family: Arial, sans-serif;
    overflow: visible;
}

/* =====================================
   DEBUG CONTENT
===================================== */

[data-project-debug-area] {
    display: flow-root;
    width: 100%;
    min-height: 100px;
    height: auto;
    margin: 0;
    padding: 8px;
    background: #050505;
    overflow: visible;
}

/* =====================================
   DEBUG OUTPUT LINES
===================================== */

.project-debug-output {
    display: block;
    width: 100%;
    height: auto;
    margin: 5px 0;
    padding: 10px;
    color: #00ff66;
    background: #07140b;
    border: 1px solid #00ff66;
    font-weight: bold;
    text-align: left;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
}

/* =====================================
   JSON CONTAINER
===================================== */

.project-debug-json {
    display: flow-root;
    width: 100%;
    height: auto;
    margin-top: 12px;
    padding: 12px;
    background: #080808;
    border: 2px solid #ff3333;
    overflow: visible;
}

.project-debug-json-heading {
    display: block;
    width: 100%;
    height: auto;
    color: #ff4444;
    font-weight: bold;
    font-size: 16px;
    margin-bottom: 12px;
    padding-bottom: 8px;
    border-bottom: 1px solid #ff3333;
}

/* =====================================
   COMPLETE JSON

   Horizontal scrolling for long lines.
   No wrapping so original JSON structure
   remains readable.
===================================== */

.project-debug-json pre {
    display: block;
    width: 100%;
    height: auto;
    min-height: 0;
    margin: 0;
    padding: 12px;
    background: #050505;
    color: #ff5555;
    font-family: Consolas, monospace;
    font-size: 12px;
    line-height: 1.5;
    white-space: pre;
    overflow-x: auto;
    overflow-y: hidden;
    user-select: text;
}

</style>

</head>

<body>

<div data-project-debug-area="true"></div>

</body>
</html>`);

        doc.close();

        const debugArea = doc.querySelector(
            "[data-project-debug-area]"
        );

        if (!debugArea) {
            throw new Error(
                "Debug insertion area could not be initialized."
            );
        }

        /* =====================================
           FIXED IFRAME HEIGHT

           NEVER EXCEEDS 500PX.
        ====================================== */

        frame.style.setProperty(
            "display",
            "block",
            "important"
        );

        frame.style.setProperty(
            "width",
            "100%",
            "important"
        );

        frame.style.setProperty(
            "height",
            CONFIG.maximumHeight + "px",
            "important"
        );

        frame.style.setProperty(
            "min-height",
            CONFIG.minimumHeight + "px",
            "important"
        );

        frame.style.setProperty(
            "max-height",
            CONFIG.maximumHeight + "px",
            "important"
        );

        frame.style.setProperty(
            "overflow",
            "auto",
            "important"
        );

        frame.style.setProperty(
            "border",
            "none",
            "important"
        );

        frame.style.setProperty(
            "margin",
            "0",
            "important"
        );

        frame.style.setProperty(
            "padding",
            "0",
            "important"
        );

        frame.setAttribute("scrolling", "yes");

        frame.height = String(CONFIG.maximumHeight);

        return {
            document: doc,
            debugArea
        };

    }

    /* =====================================================
       KEEP EXISTING DEBUG IFRAME AT 500PX MAXIMUM

       NO CONTENT MEASUREMENT.
       NO AUTOMATIC RESIZING.
    ===================================================== */

    function enforceMaximumHeight(frame) {

        if (!frame || !frame.isConnected) {
            return false;
        }

        frame.style.setProperty(
            "height",
            CONFIG.maximumHeight + "px",
            "important"
        );

        frame.style.setProperty(
            "min-height",
            CONFIG.minimumHeight + "px",
            "important"
        );

        frame.style.setProperty(
            "max-height",
            CONFIG.maximumHeight + "px",
            "important"
        );

        frame.setAttribute("scrolling", "yes");

        frame.height = String(CONFIG.maximumHeight);

        return true;

    }

    /* =====================================================
       APPEND DEBUG LINE
    ===================================================== */

    function addLine(
        debugArea,
        text,
        color = "#00ff66"
    ) {

        if (!debugArea) {
            return;
        }

        const doc = debugArea.ownerDocument;

        const element = doc.createElement("div");

        element.className = "project-debug-output";

        element.textContent = String(text);

        element.style.color = color;

        element.style.borderColor = color;

        debugArea.appendChild(element);

    }

    /* =====================================================
       CREATE COMPLETE JSON OUTPUT
    ===================================================== */

    function createJSONOutput(
        debugDocument,
        jsonData
    ) {

        const wrapper = debugDocument.createElement("div");

        wrapper.className = "project-debug-json";

        const heading = debugDocument.createElement("div");

        heading.className = "project-debug-json-heading";

        heading.textContent = "COMPLETE JSON INFORMATION";

        wrapper.appendChild(heading);

        const output = debugDocument.createElement("pre");

        output.textContent = JSON.stringify(
            jsonData,
            null,
            4
        );

        wrapper.appendChild(output);

        return wrapper;

    }

    /* =====================================================
       GET DISCOVERED FILES
    ===================================================== */

    function getDiscoveredFiles() {

        if (!window.ProjectLoader) {
            throw new Error("ProjectLoader was not found.");
        }

        if (
            typeof window.ProjectLoader.getDiscoveredProjectFiles !==
            "function"
        ) {
            throw new Error(
                "ProjectLoader.getDiscoveredProjectFiles() is unavailable."
            );
        }

        return window.ProjectLoader.getDiscoveredProjectFiles();

    }

    /* =====================================================
       GET MATCHING JSON FILE
    ===================================================== */

    function getJSONFile(cardNumber, files) {

        const file = files[cardNumber - 1];

        if (!file) {
            throw new Error(
                "JSON FILE NOT FOUND FOR CARD " +
                cardNumber +
                ". DISCOVERED FILE COUNT: " +
                files.length
            );
        }

        if (!file.url) {
            throw new Error(
                "Discovered JSON file has no URL."
            );
        }

        if (!file.filename) {
            throw new Error(
                "Discovered JSON file has no filename."
            );
        }

        return file;

    }

    /* =====================================================
       ERROR FORMATTING
    ===================================================== */

    function formatError(error) {

        if (!error) {
            return "Unknown error.";
        }

        if (error.name === "AbortError") {
            return (
                "JSON request timed out after " +
                CONFIG.jsonTimeout / 1000 +
                " seconds."
            );
        }

        return error.name
            ? error.name + ": " + error.message
            : String(error);

    }

    /* =====================================================
       DISPLAY ERROR
    ===================================================== */

    function displayError(
        debugArea,
        report,
        error
    ) {

        if (report.finished) {
            return;
        }

        report.finished = true;

        report.status = "failed";

        report.error = error;

        addLine(
            debugArea,
            "JSON STATUS: FAILED",
            "#ff3333"
        );

        addLine(
            debugArea,
            "CARD NUMBER: " + report.cardNumber,
            "#ff3333"
        );

        if (report.filename) {
            addLine(
                debugArea,
                "JSON FILE: " + report.filename,
                "#ff3333"
            );
        }

        if (report.url) {
            addLine(
                debugArea,
                "JSON URL: " + report.url,
                "#ff3333"
            );
        }

        addLine(
            debugArea,
            "DEBUG ERROR: " + error,
            "#ff3333"
        );

        console.error(
            "[PROJECT DEBUG] CARD " +
            report.cardNumber +
            " FAILED:",
            error
        );

    }

    /* =====================================================
       DISPLAY SUCCESS
    ===================================================== */

    function displaySuccess(
        debugArea,
        report,
        response,
        contentType,
        responseText,
        jsonData
    ) {

        report.finished = true;

        report.status = "loaded";

        report.data = jsonData;

        addLine(debugArea, "JSON STATUS: LOADED");

        addLine(
            debugArea,
            "CARD NUMBER: " + report.cardNumber
        );

        addLine(
            debugArea,
            "JSON FILE: " + report.filename
        );

        addLine(
            debugArea,
            "JSON URL: " + report.url
        );

        addLine(
            debugArea,
            "HTTP STATUS: " +
            response.status +
            " " +
            response.statusText
        );

        addLine(
            debugArea,
            "CONTENT TYPE: " +
            (contentType || "Unknown")
        );

        addLine(
            debugArea,
            "JSON TYPE: " +
            (
                Array.isArray(jsonData)
                    ? "Array"
                    : "Object"
            )
        );

        addLine(
            debugArea,
            "PROPERTIES: " +
            Object.keys(jsonData).length
        );

        addLine(
            debugArea,
            "RESPONSE SIZE: " +
            responseText.length +
            " characters"
        );

        /* =====================================
           INSERT COMPLETE JSON

           Content scrolls inside the iframe
           if total content exceeds 500px.
        ====================================== */

        debugArea.appendChild(
            createJSONOutput(
                debugArea.ownerDocument,
                jsonData
            )
        );

        console.log(
            "[PROJECT DEBUG] COMPLETE JSON LOADED:",
            {
                cardNumber: report.cardNumber,
                filename: report.filename,
                properties: Object.keys(jsonData).length,
                responseCharacters: responseText.length,
                maximumIframeHeight: CONFIG.maximumHeight,
                jsonData
            }
        );

    }

    /* =====================================================
       FETCH, READ AND PARSE JSON
    ===================================================== */

    async function loadJSON(
        frame,
        debugArea,
        report,
        file
    ) {

        const controller = new AbortController();

        const timeout = setTimeout(
            () => controller.abort(),
            CONFIG.jsonTimeout
        );

        report.filename = file.filename;

        report.url = file.url;

        try {

            if (!frame.isConnected) {
                return;
            }

            addLine(debugArea, "JSON FILE FOUND");

            addLine(
                debugArea,
                "JSON FILE: " + file.filename
            );

            addLine(
                debugArea,
                "JSON URL: " + file.url
            );

            addLine(debugArea, "FETCHING JSON...");

            const response = await fetch(
                file.url,
                {
                    method: "GET",
                    cache: CONFIG.cache,
                    redirect: "follow",
                    signal: controller.signal
                }
            );

            if (!response.ok) {
                throw new Error(
                    "HTTP " +
                    response.status +
                    " " +
                    response.statusText
                );
            }

            const contentType =
                response.headers.get("content-type") || "";

            if (
                contentType.includes("text/html") ||
                contentType.includes("application/xhtml+xml")
            ) {
                throw new Error(
                    "Server returned HTML instead of JSON."
                );
            }

            addLine(debugArea, "READING JSON...");

            const responseText = await response.text();

            if (!responseText.trim()) {
                throw new Error("JSON file is empty.");
            }

            addLine(debugArea, "PARSING JSON...");

            let jsonData;

            try {
                jsonData = JSON.parse(responseText);
            } catch (error) {
                throw new SyntaxError(
                    "JSON parsing failed: " + error.message
                );
            }

            if (
                jsonData === null ||
                typeof jsonData !== "object"
            ) {
                throw new TypeError(
                    "JSON root must be an object or array."
                );
            }

            if (!frame.isConnected) {
                return;
            }

            displaySuccess(
                debugArea,
                report,
                response,
                contentType,
                responseText,
                jsonData
            );

        } catch (error) {

            if (frame.isConnected) {
                displayError(
                    debugArea,
                    report,
                    formatError(error)
                );
            }

        } finally {

            clearTimeout(timeout);

            if (frame.isConnected) {
                enforceMaximumHeight(frame);
            }

        }

    }

    /* =====================================================
       WAIT FOR PROJECT DISCOVERY
    ===================================================== */

    function waitForDiscovery(
        frame,
        debugArea,
        report
    ) {

        const startedAt = Date.now();

        function check() {

            if (report.finished || !frame.isConnected) {
                return;
            }

            let files;

            try {
                files = getDiscoveredFiles();
            } catch (error) {

                if (
                    Date.now() - startedAt >=
                    CONFIG.discoveryTimeout
                ) {
                    displayError(
                        debugArea,
                        report,
                        formatError(error)
                    );

                    return;
                }

                setTimeout(
                    check,
                    CONFIG.discoveryCheckInterval
                );

                return;
            }

            if (!Array.isArray(files) || files.length === 0) {

                if (
                    Date.now() - startedAt >=
                    CONFIG.discoveryTimeout
                ) {
                    displayError(
                        debugArea,
                        report,
                        "No JSON files were discovered before the timeout."
                    );

                    return;
                }

                setTimeout(
                    check,
                    CONFIG.discoveryCheckInterval
                );

                return;
            }

            let file;

            try {
                file = getJSONFile(
                    report.cardNumber,
                    files
                );
            } catch (error) {

                displayError(
                    debugArea,
                    report,
                    formatError(error)
                );

                return;
            }

            loadJSON(
                frame,
                debugArea,
                report,
                file
            );

        }

        check();

    }

    /* =====================================================
       MARK EXISTING DEBUG SLOT FILLED
    ===================================================== */

    function markDebugFilled(slot) {

        if (!slot) {
            return false;
        }

        let marked = false;

        if (
            window.ProjectSlotMaker &&
            typeof window.ProjectSlotMaker.markDebugFilled ===
            "function"
        ) {
            marked = window.ProjectSlotMaker.markDebugFilled(
                slot.cardNumber
            );
        }

        if (slot.debugFrame) {
            slot.debugFrame.dataset.filled = "true";
            slot.debugFrame.dataset.debugLoaded = "true";
        }

        if (slot.debugContainer) {
            slot.debugContainer.dataset.debugLoaded = "true";
        }

        console.log(
            "[PROJECT DEBUG] EXISTING SLOT MARKED:",
            {
                cardNumber: slot.cardNumber,
                markedBySlotMaker: marked
            }
        );

        return true;

    }

    /* =====================================================
       FILL ONE EXISTING DEBUG SLOT
    ===================================================== */

    function fillDebugSlot(slot) {

        if (!slot) {
            return false;
        }

        const frame = slot.debugFrame;

        if (!frame) {
            console.error(
                "[PROJECT DEBUG] EXISTING DEBUG IFRAME MISSING:",
                slot
            );

            return false;
        }

        if (!frame.classList.contains("projectDebugSlot")) {
            console.error(
                "[PROJECT DEBUG] WRONG DEBUG IFRAME:",
                frame
            );

            return false;
        }

        if (processedFrames.has(frame)) {
            return true;
        }

        processedFrames.add(frame);

        try {

            const result = initializeDebugFrame(
                frame,
                slot.cardNumber
            );

            const debugArea = result.debugArea;

            /* =====================================
               CONNECT FRAME TO DEBUG AREA
            ====================================== */

            debugArea.__projectDebugFrame = frame;

            /* =====================================
               DISPLAY FOUND
            ====================================== */

            addLine(debugArea, "FOUND");

            addLine(
                debugArea,
                "CARD NUMBER: " + slot.cardNumber
            );

            /* =====================================
               CREATE REPORT
            ====================================== */

            const report = {

                cardNumber: slot.cardNumber,

                status: "pending",

                filename: "",

                url: "",

                error: "",

                data: null,

                finished: false

            };

            reports.set(
                slot.projectGroup,
                report
            );

            /* =====================================
               MARK SLOT FILLED
            ====================================== */

            markDebugFilled(slot);

            /* =====================================
               FIND MATCHING JSON
            ====================================== */

            waitForDiscovery(
                frame,
                debugArea,
                report
            );

            console.log(
                "[PROJECT DEBUG] EXISTING DEBUG SLOT CONNECTED:",
                {
                    cardNumber: slot.cardNumber,
                    projectPath: slot.projectPath,
                    existingIframe: frame,
                    newIframeCreated: false,
                    automaticResizing: false,
                    maximumHeight: CONFIG.maximumHeight,
                    internalScrolling: true
                }
            );

            return true;

        } catch (error) {

            console.error(
                "[PROJECT DEBUG] COULD NOT FILL DEBUG SLOT:",
                error
            );

            return false;

        }

    }

    /* =====================================================
       FILL ALL EXISTING DEBUG SLOTS
    ===================================================== */

    function fillAllDebugSlots() {

        if (
            !window.ProjectSlotMaker ||
            typeof window.ProjectSlotMaker.getAll !==
            "function"
        ) {
            console.error(
                "[PROJECT DEBUG] ProjectSlotMaker is unavailable."
            );

            return 0;
        }

        const slots = window.ProjectSlotMaker.getAll();

        if (!Array.isArray(slots)) {
            console.error(
                "[PROJECT DEBUG] Invalid slot list."
            );

            return 0;
        }

        let filled = 0;

        slots.forEach(slot => {

            if (fillDebugSlot(slot)) {
                filled++;
            }

        });

        console.log(
            "[PROJECT DEBUG] DEBUG SLOT FILL REPORT:",
            {
                existingSlots: slots.length,
                slotsFilled: filled,
                newIframesCreated: 0,
                maximumHeight: CONFIG.maximumHeight
            }
        );

        return filled;

    }

    /* =====================================================
       INITIALIZE
    ===================================================== */

    function initialize() {

        if (initialized) {
            return;
        }

        const container = document.getElementById(
            CONFIG.containerId
        );

        if (!container) {
            console.error(
                "[PROJECT DEBUG] #projectCardsContainer not found."
            );

            return;
        }

        initialized = true;

        /* =====================================
           CATCH ALREADY CREATED SLOTS
        ====================================== */

        if (
            window.ProjectSlotsReady === true &&
            window.ProjectSlotMaker
        ) {
            fillAllDebugSlots();
        }

        /* =====================================
           CATCH FUTURE SLOT CREATION
        ====================================== */

        window.addEventListener(
            "projectSlotsCreated",
            () => {
                fillAllDebugSlots();
            }
        );

        /* =====================================
           PUBLIC DEBUG API
        ====================================== */

        window.ProjectDebug = Object.freeze({

            scan: fillAllDebugSlots,

            fillAll: fillAllDebugSlots,

            resize: cardNumber => {

                const slot = window.ProjectSlotMaker?.get?.(
                    cardNumber
                );

                if (!slot?.debugFrame) {
                    return false;
                }

                return enforceMaximumHeight(
                    slot.debugFrame
                );

            },

            resizeAll: () => {

                const slots =
                    window.ProjectSlotMaker?.getAll?.() || [];

                let updated = 0;

                slots.forEach(slot => {

                    if (
                        slot.debugFrame &&
                        enforceMaximumHeight(slot.debugFrame)
                    ) {
                        updated++;
                    }

                });

                return updated;

            },

            getReport: group => {
                return reports.get(group) || null;
            },

            reportJSON: (
                group,
                succeeded,
                error,
                details = {}
            ) => {

                const report = reports.get(group);

                if (!report || report.finished) {
                    return;
                }

                const slots =
                    window.ProjectSlotMaker?.getAll?.() || [];

                const slot = slots.find(item =>
                    item.projectGroup === group
                );

                if (!slot?.debugFrame?.contentDocument) {
                    return;
                }

                const debugArea =
                    slot.debugFrame.contentDocument.querySelector(
                        "[data-project-debug-area]"
                    );

                if (!debugArea) {
                    return;
                }

                if (!succeeded) {

                    displayError(
                        debugArea,
                        report,
                        formatError(
                            error || "JSON loading failed."
                        )
                    );

                    return;

                }

                report.finished = true;

                report.status = "loaded";

                report.filename =
                    details.filename || report.filename;

                report.url =
                    details.url || report.url;

                report.data =
                    details.data ?? report.data;

                if (report.data !== null) {

                    addLine(debugArea, "JSON STATUS: LOADED");

                    addLine(
                        debugArea,
                        "CARD NUMBER: " + report.cardNumber
                    );

                    addLine(
                        debugArea,
                        "JSON FILE: " + report.filename
                    );

                    addLine(
                        debugArea,
                        "JSON URL: " + report.url
                    );

                    addLine(
                        debugArea,
                        "PROPERTIES: " +
                        Object.keys(report.data).length
                    );

                    debugArea.appendChild(
                        createJSONOutput(
                            debugArea.ownerDocument,
                            report.data
                        )
                    );

                }

                enforceMaximumHeight(slot.debugFrame);

            }

        });

        console.log(
            "[PROJECT DEBUG] INITIALIZED:",
            {
                slotMakerAvailable:
                    !!window.ProjectSlotMaker,

                slotsReady:
                    window.ProjectSlotsReady === true,

                newIframesCreated: 0,

                automaticResizing: false,

                maximumDebugHeight: CONFIG.maximumHeight,

                internalScrolling: true
            }
        );

    }

    /* =====================================================
       START
    ===================================================== */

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
