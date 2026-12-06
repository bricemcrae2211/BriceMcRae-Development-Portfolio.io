
"use strict";

/* =========================================================
   PROJECT DEBUG CARD LOADER

   RESPONSIBILITIES:
   01. Find projectCardsContainer.
   02. Find every existing projectGroup.
   03. Find each group's projectDebugSlot.
   04. Load project-debug-card.html.
   05. Insert the debug card into EVERY debug slot.
   06. Remove the Debug Information Slot placeholder.
   07. Monitor newly created project groups.
   08. Check the results every 5 seconds.
   09. Display a copyable diagnostic report every 5 seconds.

   IMPORTANT:
   This loader does not create project groups.
   This loader does not load project JSON.
   This loader does not control project card slots.
========================================================= */

const ProjectDebugCardLoader = (() => {

    /* =====================================================
       CONFIGURATION
    ===================================================== */

    const CONFIG = {
        containerId: "projectCardsContainer",

        groupSelector: ".projectGroup",

        debugSlotSelector: "[data-project-debug-slot]",

        templateFile: "project-debug-card.html",

        checkInterval: 5000,

        popupId: "projectDebugReportPopup",

        loadedAttribute: "data-debug-card-loaded"
    };


    /* =====================================================
       STATE
    ===================================================== */

    let container = null;

    let templateHTML = null;

    let templateURL = null;

    let observer = null;

    let intervalId = null;

    let scanRunning = false;

    let popup = null;

    let lastReport = "";

    let scanNumber = 0;

    let initialized = false;


    /* =====================================================
       SCRIPT LOCATION
    ===================================================== */

    function getScriptURL() {

        const scripts = document.querySelectorAll("script");

        for (const script of scripts) {

            if (
                script.src &&
                script.src.includes("project-debug-card-loader.js")
            ) {
                return script.src;
            }
        }

        return window.location.href;
    }


    function getTemplateURL() {

        return new URL(
            CONFIG.templateFile,
            getScriptURL()
        ).href;
    }


    /* =====================================================
       FIND PROJECT CONTAINER
    ===================================================== */

    function findContainer() {

        container = document.getElementById(
            CONFIG.containerId
        );

        return container;
    }


    /* =====================================================
       LOAD DEBUG CARD TEMPLATE
    ===================================================== */

    async function loadTemplate() {

        if (templateHTML !== null) {
            return templateHTML;
        }

        templateURL = getTemplateURL();

        const response = await fetch(templateURL, {
            cache: "no-store"
        });

        if (!response.ok) {

            throw new Error(
                "Template request failed. HTTP " +
                response.status +
                " | URL: " +
                templateURL
            );
        }

        templateHTML = await response.text();

        if (!templateHTML.trim()) {

            throw new Error(
                "The debug card HTML file is empty."
            );
        }

        return templateHTML;
    }


    /* =====================================================
       FIND EVERY PROJECT GROUP
    ===================================================== */

    function findProjectGroups() {

        if (!container) {
            return [];
        }

        return Array.from(
            container.querySelectorAll(
                CONFIG.groupSelector
            )
        );
    }


    /* =====================================================
       FIND DEBUG SLOT IN A PROJECT GROUP
    ===================================================== */

    function findDebugSlot(group) {

        if (!group) {
            return null;
        }

        // First check direct children.
        for (const child of group.children) {

            if (
                child.matches(
                    CONFIG.debugSlotSelector
                )
            ) {
                return child;
            }
        }

        // Then check descendants.
        return group.querySelector(
            CONFIG.debugSlotSelector
        );
    }


    /* =====================================================
       CHECK WHETHER SLOT ALREADY HAS DEBUG CARD
    ===================================================== */

    function isAlreadyLoaded(slot) {

        if (!slot) {
            return false;
        }

        return (
            slot.getAttribute(
                CONFIG.loadedAttribute
            ) === "true"
        );
    }


    /* =====================================================
       INSERT DEBUG CARD INTO SLOT
    ===================================================== */

    async function fillSlot(slot) {

        if (!slot) {

            throw new Error(
                "Cannot fill a missing debug slot."
            );
        }

        if (isAlreadyLoaded(slot)) {
            return true;
        }

        const html = await loadTemplate();

        const template = document.createElement(
            "template"
        );

        template.innerHTML = html;

        const fragment = template.content.cloneNode(
            true
        );

        if (!fragment.childNodes.length) {

            throw new Error(
                "Debug card template produced no content."
            );
        }

        // Replace the placeholder and all existing slot content.
        slot.replaceChildren(fragment);

        slot.setAttribute(
            CONFIG.loadedAttribute,
            "true"
        );

        return true;
    }


    /* =====================================================
       DIAGNOSTIC REPORT
    ===================================================== */

    function createReport(results) {

        const lines = [];

        lines.push("PROJECT DEBUG CARD LOADER");
        lines.push("=========================");
        lines.push("");

        lines.push("Scan number: " + scanNumber);
        lines.push("Time: " + new Date().toLocaleString());
        lines.push("");

        lines.push("TEMPLATE");
        lines.push("--------");

        lines.push(
            "Template URL: " +
            (templateURL || getTemplateURL())
        );

        lines.push(
            "Template loaded: " +
            (templateHTML !== null ? "YES" : "NO")
        );

        lines.push("");

        lines.push("PROJECT CONTAINER");
        lines.push("-----------------");

        lines.push(
            "Container found: " +
            (container ? "YES" : "NO")
        );

        lines.push(
            "Container ID: " +
            CONFIG.containerId
        );

        lines.push("");

        lines.push("PROJECT GROUP RESULTS");
        lines.push("---------------------");

        lines.push(
            "Total project groups: " +
            results.totalGroups
        );

        lines.push(
            "Debug slots found: " +
            results.slotsFound
        );

        lines.push(
            "Debug cards loaded: " +
            results.loaded
        );

        lines.push(
            "Already loaded: " +
            results.alreadyLoaded
        );

        lines.push(
            "Missing debug slots: " +
            results.missingSlots
        );

        lines.push(
            "Failed insertions: " +
            results.failed
        );

        lines.push(
            "Placeholder still present: " +
            results.placeholdersRemaining
        );

        lines.push("");

        lines.push("INDIVIDUAL PROJECT GROUPS");
        lines.push("-------------------------");

        if (results.groups.length === 0) {

            lines.push(
                "NO PROJECT GROUPS FOUND."
            );
        }

        results.groups.forEach((group, index) => {

            lines.push("");

            lines.push(
                "PROJECT GROUP " + (index + 1)
            );

            lines.push(
                "Group found: " +
                (group.found ? "YES" : "NO")
            );

            lines.push(
                "Debug slot found: " +
                (group.slotFound ? "YES" : "NO")
            );

            lines.push(
                "Debug card loaded: " +
                (group.loaded ? "YES" : "NO")
            );

            lines.push(
                "Placeholder remains: " +
                (group.placeholder ? "YES" : "NO")
            );

            lines.push(
                "Error: " +
                (group.error || "NONE")
            );
        });

        lines.push("");
        lines.push("END OF REPORT");

        return lines.join("\n");
    }


    /* =====================================================
       COPY REPORT
    ===================================================== */

    async function copyReport(textArea, status) {

        textArea.focus();
        textArea.select();
        textArea.setSelectionRange(
            0,
            textArea.value.length
        );

        try {

            await navigator.clipboard.writeText(
                textArea.value
            );

            status.textContent =
                "REPORT COPIED SUCCESSFULLY.";

            return true;

        } catch (error) {

            // Fallback for browsers where Clipboard API
            // is unavailable or blocked.
            try {

                const copied = document.execCommand(
                    "copy"
                );

                if (copied) {

                    status.textContent =
                        "REPORT COPIED SUCCESSFULLY.";

                    return true;
                }

            } catch (fallbackError) {
                // Continue to manual copy instructions.
            }

            status.textContent =
                "AUTOMATIC COPY FAILED. SELECT THE TEXT AND PRESS CTRL+C.";

            textArea.focus();
            textArea.select();

            return false;
        }
    }


    /* =====================================================
       CREATE COPYABLE REPORT POPUP
    ===================================================== */

    function showCopyableReport(report) {

        lastReport = report;

        // Reuse the existing popup rather than creating
        // multiple popups.
        if (popup) {

            const existingTextArea =
                popup.querySelector(
                    "#projectDebugReportText"
                );

            const existingStatus =
                popup.querySelector(
                    "#projectDebugReportStatus"
                );

            if (existingTextArea) {
                existingTextArea.value = report;
            }

            if (existingStatus) {
                existingStatus.textContent =
                    "NEW REPORT GENERATED.";
            }

            if (existingTextArea) {

                existingTextArea.focus();
                existingTextArea.select();
            }

            return;
        }

        popup = document.createElement("div");

        popup.id = CONFIG.popupId;

        popup.style.cssText = `
            position: fixed;
            inset: 0;
            z-index: 999999;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            background: rgba(0, 0, 0, 0.90);
        `;

        const panel = document.createElement("div");

        panel.style.cssText = `
            display: flex;
            flex-direction: column;
            gap: 12px;
            width: min(1000px, 96vw);
            height: min(850px, 95vh);
            padding: 20px;
            background: #111;
            color: #fff;
            border: 2px solid #00ff00;
            box-sizing: border-box;
            font-family: monospace;
        `;

        const heading = document.createElement("h2");

        heading.textContent =
            "PROJECT DEBUG DIAGNOSTIC REPORT";

        heading.style.cssText = `
            margin: 0;
            color: #00ff00;
            font-size: 20px;
        `;

        const instructions = document.createElement("p");

        instructions.textContent =
            "A new report is generated every 5 seconds. Click COPY REPORT to copy the diagnostic information.";

        instructions.style.cssText = `
            margin: 0;
            color: #ccc;
            font-size: 13px;
        `;

        const textArea = document.createElement("textarea");

        textArea.id = "projectDebugReportText";
        textArea.value = report;
        textArea.readOnly = true;

        textArea.style.cssText = `
            flex: 1;
            width: 100%;
            min-height: 0;
            resize: none;
            box-sizing: border-box;
            padding: 12px;
            background: #050505;
            color: #00ff00;
            border: 1px solid #555;
            font-family: monospace;
            font-size: 13px;
            line-height: 1.5;
            white-space: pre;
            overflow: auto;
        `;

        const status = document.createElement("div");

        status.id = "projectDebugReportStatus";

        status.textContent =
            "REPORT READY. CLICK COPY REPORT.";

        status.style.cssText = `
            min-height: 20px;
            color: #00ff00;
            font-size: 13px;
        `;

        const buttons = document.createElement("div");

        buttons.style.cssText = `
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
        `;

        const copyButton = document.createElement("button");

        copyButton.type = "button";
        copyButton.textContent = "COPY REPORT";

        copyButton.style.cssText = `
            padding: 12px 20px;
            background: #00ff00;
            color: #000;
            border: none;
            font-weight: bold;
            cursor: pointer;
            font-family: monospace;
        `;

        copyButton.addEventListener("click", () => {

            copyReport(
                textArea,
                status
            );

        });

        const selectButton = document.createElement("button");

        selectButton.type = "button";
        selectButton.textContent = "SELECT ALL TEXT";

        selectButton.style.cssText = `
            padding: 12px 20px;
            background: #333;
            color: #fff;
            border: 1px solid #777;
            cursor: pointer;
            font-family: monospace;
        `;

        selectButton.addEventListener("click", () => {

            textArea.focus();
            textArea.select();

            status.textContent =
                "ALL REPORT TEXT SELECTED. PRESS CTRL+C.";
        });

        const closeButton = document.createElement("button");

        closeButton.type = "button";
        closeButton.textContent = "CLOSE";

        closeButton.style.cssText = `
            padding: 12px 20px;
            background: #700;
            color: #fff;
            border: 1px solid #f00;
            cursor: pointer;
            font-family: monospace;
        `;

        closeButton.addEventListener("click", () => {

            popup.remove();
            popup = null;

        });

        buttons.append(
            copyButton,
            selectButton,
            closeButton
        );

        panel.append(
            heading,
            instructions,
            textArea,
            status,
            buttons
        );

        popup.appendChild(panel);

        document.body.appendChild(popup);

        // Automatically select the report when opened.
        textArea.focus();
        textArea.select();
    }


    /* =====================================================
       SCAN EVERY PROJECT GROUP
    ===================================================== */

    async function scan() {

        if (scanRunning) {
            return lastReport;
        }

        scanRunning = true;

        scanNumber++;

        const results = {

            totalGroups: 0,

            slotsFound: 0,

            loaded: 0,

            alreadyLoaded: 0,

            missingSlots: 0,

            failed: 0,

            placeholdersRemaining: 0,

            groups: []
        };

        try {

            findContainer();

            if (!container) {

                lastReport = createReport(results);

                showCopyableReport(lastReport);

                return lastReport;
            }

            const groups = findProjectGroups();

            results.totalGroups = groups.length;

            // Load the template once before processing
            // individual groups.
            try {

                await loadTemplate();

            } catch (error) {

                results.failed = groups.length;

                groups.forEach((group, index) => {

                    results.groups.push({
                        found: true,
                        slotFound: false,
                        loaded: false,
                        placeholder: false,
                        error: error.message
                    });

                });

                lastReport = createReport(results);

                showCopyableReport(lastReport);

                return lastReport;
            }

            // Process every group independently.
            for (
                let index = 0;
                index < groups.length;
                index++
            ) {

                const group = groups[index];

                const groupResult = {

                    found: true,

                    slotFound: false,

                    loaded: false,

                    placeholder: false,

                    error: ""
                };

                const slot = findDebugSlot(group);

                if (!slot) {

                    results.missingSlots++;

                    groupResult.error =
                        "No debug slot found in this project group.";

                    results.groups.push(groupResult);

                    continue;
                }

                results.slotsFound++;

                groupResult.slotFound = true;

                try {

                    if (isAlreadyLoaded(slot)) {

                        results.alreadyLoaded++;

                    } else {

                        await fillSlot(slot);

                        results.loaded++;
                    }

                    groupResult.loaded = isAlreadyLoaded(slot);

                    // Check for the original placeholder.
                    const placeholderText =
                        slot.textContent.includes(
                            "Debug Information Slot"
                        );

                    groupResult.placeholder =
                        placeholderText;

                    if (placeholderText) {

                        results.placeholdersRemaining++;
                    }

                    if (!groupResult.loaded) {

                        groupResult.error =
                            "Debug card was not marked as loaded.";
                    }

                } catch (error) {

                    results.failed++;

                    groupResult.error = error.message;
                }

                results.groups.push(groupResult);
            }

        } catch (error) {

            results.failed++;

            results.groups.push({
                found: false,
                slotFound: false,
                loaded: false,
                placeholder: false,
                error: error.message
            });

        } finally {

            lastReport = createReport(results);

            scanRunning = false;
        }

        showCopyableReport(lastReport);

        return lastReport;
    }


    /* =====================================================
       WATCH FOR NEW PROJECT GROUPS
    ===================================================== */

    function startObserver() {

        if (!container || observer) {
            return;
        }

        observer = new MutationObserver(() => {

            scan();

        });

        observer.observe(container, {

            childList: true,

            subtree: true

        });
    }


    /* =====================================================
       START 5-SECOND DIAGNOSTIC CHECK
    ===================================================== */

    function startInterval() {

        if (intervalId) {
            clearInterval(intervalId);
        }

        intervalId = setInterval(() => {

            scan();

        }, CONFIG.checkInterval);
    }


    /* =====================================================
       INITIALIZE
    ===================================================== */

    async function initialize() {

        if (initialized) {
            return;
        }

        initialized = true;

        findContainer();

        if (!container) {

            // Retry if the project container has not
            // been created yet.
            const retry = setInterval(() => {

                if (findContainer()) {

                    clearInterval(retry);

                    startObserver();

                    scan();

                }

            }, 250);

            startInterval();

            return;
        }

        startObserver();

        await scan();

        startInterval();
    }


    /* =====================================================
       PUBLIC API
    ===================================================== */

    return {

        initialize,

        scan,

        findDebugSlot,

        fillSlot,

        getReport() {
            return lastReport;
        },

        getTemplateURL() {
            return getTemplateURL();
        },

        showCopyableReport() {
            showCopyableReport(lastReport);
        }

    };

})();


/* =========================================================
   START LOADER
========================================================= */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        () => {
            ProjectDebugCardLoader.initialize();
        },
        { once: true }
    );

} else {

    ProjectDebugCardLoader.initialize();

}


/* =========================================================
   GLOBAL ACCESS
========================================================= */

window.ProjectDebugCardLoader =
    ProjectDebugCardLoader;
