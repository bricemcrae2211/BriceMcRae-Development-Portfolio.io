"use strict";

/* =========================================================
   PROJECT DEBUG

   RESPONSIBILITIES:
   01. Receive created project cards.
   02. Find existing debug HTML inside each card.
   03. Connect each debug button.
   04. Read projectInformationPageCache.
   05. Match JSON information to the correct card.
   06. Update each project's individual loader.
   07. Display complete JSON information.
   08. Display property counts.
   09. Display failed JSON information.

   HTML:
   Supplied by the parent project-card wrapper.

   JAVASCRIPT:
   Functionality and data only.

   NO ADMIN CHECKING.
   NO ACCOUNT STATUS CHECKING.
   NO VISIBILITY CONTROL.
   NO DYNAMIC HTML CREATION.

   STORAGE:
   projectInformationPageCache
========================================================= */

(() => {

    const STORAGE_KEY = "projectInformationPageCache";

    /* =====================================================
       PAGE ELEMENTS
    ===================================================== */

    const status =
        document.getElementById("projectLoadStatus");

    const validCount =
        document.getElementById("validProjectCount");

    const invalidCount =
        document.getElementById("invalidProjectCount");

    /* =====================================================
       SCRIPT STATE
    ===================================================== */

    let processing = false;

    let lastProcessedCards = null;

    /* =====================================================
       NORMALIZE URL
    ===================================================== */

    function normalizeURL(url) {

        return String(url || "")
            .replace(/\\/g, "/")
            .trim();

    }

    /* =====================================================
       FIND EXISTING DEBUG HTML
    ===================================================== */

    function findDebugArea(card) {

        if (!card || !card.wrapper) {

            throw new Error(
                "Project wrapper is missing."
            );

        }

        const button =
            card.wrapper.querySelector(
                "[data-project-debug-button]"
            );

        const section =
            card.wrapper.querySelector(
                "[data-project-debug-area]"
            );

        if (!button) {

            throw new Error(
                `Project ${card.cardNumber} is missing its debug button HTML.`
            );

        }

        if (!section) {

            throw new Error(
                `Project ${card.cardNumber} is missing its debug area HTML.`
            );

        }

        const elements = {

            button,

            section,

            filename:
                section.querySelector(".projectJsonFilename"),

            loader:
                section.querySelector(".projectJsonLoader"),

            loaderProgress:
                section.querySelector(".projectJsonLoaderProgress"),

            loaderStatus:
                section.querySelector(".projectJsonLoaderStatus"),

            propertyCount:
                section.querySelector(".projectJsonPropertyCount"),

            loadResult:
                section.querySelector(".projectJsonLoadResult"),

            output:
                section.querySelector(".projectJsonContent"),

            error:
                section.querySelector(".projectJsonError")

        };

        for (const [name, element] of Object.entries(elements)) {

            if (!element) {

                throw new Error(
                    `Project ${card.cardNumber} is missing HTML element: ${name}.`
                );

            }

        }

        return elements;

    }

    /* =====================================================
       CONNECT PROJECT DEBUG BUTTON
    ===================================================== */

    function connectDebugButton(debugArea) {

        if (
            debugArea.button.dataset.debugListenerConnected === "true"
        ) {
            return;
        }

        debugArea.button.addEventListener(
            "click",
            () => {

                console.log(
                    "[PROJECT DEBUG] BUTTON CLICKED:",
                    {
                        project: debugArea.projectFilename,
                        card: debugArea.cardNumber,
                        jsonFile: debugArea.jsonFile,
                        jsonLoaded: debugArea.jsonLoaded,
                        information: debugArea.information
                    }
                );

            }
        );

        debugArea.button.dataset.debugListenerConnected = "true";

    }

    /* =====================================================
       INITIALIZE ONE PROJECT DEBUG AREA
    ===================================================== */

    function initializeDebugArea(card) {

        const elements = findDebugArea(card);

        elements.cardNumber =
            card.cardNumber;

        elements.jsonFile =
            card.jsonFile;

        elements.projectFilename =
            card.filename;

        elements.information = null;

        elements.jsonLoaded = false;

        elements.filename.textContent =
            `PROJECT ${card.cardNumber} — ${card.filename}`;

        elements.section.dataset.cardNumber =
            String(card.cardNumber);

        elements.section.dataset.jsonFile =
            card.jsonFile;

        connectDebugButton(elements);

        return elements;

    }

    /* =====================================================
       INITIALIZE ALL PROJECT DEBUG AREAS
    ===================================================== */

    function initializeAllDebugAreas(cards) {

        const debugAreas = [];

        cards.forEach(card => {

            try {

                debugAreas.push(
                    initializeDebugArea(card)
                );

            } catch (error) {

                console.error(
                    "[PROJECT DEBUG] HTML INITIALIZATION FAILED:",
                    error
                );

            }

        });

        window.ProjectDebugAreas = debugAreas;

        console.log(
            "[PROJECT DEBUG] HTML INITIALIZATION:",
            {
                projects: cards.length,
                initialized: debugAreas.length
            }
        );

        return debugAreas;

    }

    /* =====================================================
       UPDATE INDIVIDUAL PROJECT LOADER
    ===================================================== */

    function updateProjectLoader(
        debugArea,
        percentage,
        message
    ) {

        debugArea.loaderProgress.style.width =
            `${Math.max(0, Math.min(100, percentage))}%`;

        debugArea.loaderStatus.textContent =
            message;

    }

    /* =====================================================
       READ LOCAL STORAGE CACHE
    ===================================================== */

    function readLocalStorageCache() {

        const raw =
            localStorage.getItem(STORAGE_KEY);

        if (!raw) return null;

        const cache =
            JSON.parse(raw);

        if (
            !cache ||
            !Array.isArray(cache.information)
        ) {

            return null;

        }

        return cache;

    }

    /* =====================================================
       NORMALIZE LOADER RESULT
    ===================================================== */

    function normalizeLoaderResult(result) {

        if (Array.isArray(result)) {

            return {
                information: result
            };

        }

        if (
            result &&
            Array.isArray(result.information)
        ) {

            return result;

        }

        return null;

    }

    /* =====================================================
       GET STORED PROJECT INFORMATION
    ===================================================== */

    async function getStoredInformation() {

        let cache = null;

        try {

            cache =
                readLocalStorageCache();

        } catch (error) {

            console.error(
                "[PROJECT DEBUG] LOCAL STORAGE READ ERROR:",
                error
            );

        }

        if (
            !cache &&
            window.ProjectInformationLoader &&
            typeof window.ProjectInformationLoader.getStoredInformation === "function"
        ) {

            try {

                cache = normalizeLoaderResult(
                    window.ProjectInformationLoader.getStoredInformation()
                );

            } catch (error) {

                console.error(
                    "[PROJECT DEBUG] LOADER CACHE READ FAILED:",
                    error
                );

            }

        }

        if (!cache) {

            if (!window.ProjectInformationLoader) {

                throw new Error(
                    "ProjectInformationLoader is not available."
                );

            }

            if (
                typeof window.ProjectInformationLoader.loadAll !== "function"
            ) {

                throw new Error(
                    "ProjectInformationLoader.loadAll() is missing."
                );

            }

            if (status) {

                status.textContent =
                    "Loading project JSON information...";

            }

            await window.ProjectInformationLoader.loadAll();

            try {

                cache =
                    readLocalStorageCache();

            } catch (error) {

                console.error(
                    "[PROJECT DEBUG] GENERATED CACHE READ FAILED:",
                    error
                );

            }

            if (
                !cache &&
                typeof window.ProjectInformationLoader.getStoredInformation === "function"
            ) {

                cache = normalizeLoaderResult(
                    window.ProjectInformationLoader.getStoredInformation()
                );

            }

        }

        if (
            !cache ||
            !Array.isArray(cache.information)
        ) {

            throw new Error(
                `Could not retrieve information from "${STORAGE_KEY}".`
            );

        }

        return cache.information;

    }

    /* =====================================================
       DISPLAY FAILED JSON INFORMATION
    ===================================================== */

    function displayFailedInformation(
        debugArea,
        message
    ) {

        debugArea.information = null;

        debugArea.jsonLoaded = false;

        debugArea.propertyCount.textContent =
            "0 top-level properties";

        debugArea.loadResult.textContent =
            "FAILED";

        debugArea.output.textContent =
            "FAILED TO LOAD PROJECT JSON\n\n" +
            "Project: " + debugArea.projectFilename +
            "\n\nCard: " + debugArea.cardNumber +
            "\n\nJSON File: " + debugArea.jsonFile +
            "\n\nError: " + message;

        debugArea.error.textContent =
            message;

        updateProjectLoader(
            debugArea,
            100,
            "JSON loading failed."
        );

    }

    /* =====================================================
       DISPLAY COMPLETE JSON INFORMATION
    ===================================================== */

    function displayStoredInformation(
        debugArea,
        result
    ) {

        try {

            if (!result || result.success !== true) {

                displayFailedInformation(
                    debugArea,
                    result?.error ||
                    "The stored JSON result was unsuccessful."
                );

                return false;

            }

            const information =
                result.information;

            const completeJSON =
                JSON.stringify(
                    information,
                    null,
                    4
                );

            if (typeof completeJSON !== "string") {

                throw new Error(
                    "Stored information could not be converted into JSON text."
                );

            }

            let propertyCount = 1;

            if (
                information !== null &&
                typeof information === "object"
            ) {

                propertyCount =
                    Object.keys(information).length;

            }

            debugArea.output.textContent =
                completeJSON;

            debugArea.propertyCount.textContent =
                `${propertyCount} top-level properties`;

            debugArea.loadResult.textContent =
                "SUCCESS";

            debugArea.information =
                information;

            debugArea.jsonLoaded = true;

            debugArea.error.textContent = "";

            updateProjectLoader(
                debugArea,
                100,
                "Project JSON loaded successfully."
            );

            return true;

        } catch (error) {

            displayFailedInformation(
                debugArea,
                error.message
            );

            console.error(
                "[PROJECT DEBUG] JSON DISPLAY FAILED:",
                error
            );

            return false;

        }

    }

    /* =====================================================
       MATCH JSON INFORMATION TO PROJECTS
    ===================================================== */

    function populateDebugAreas(
        debugAreas,
        storedInformation
    ) {

        const resultsByURL = new Map();

        storedInformation.forEach(result => {

            if (!result || !result.url) return;

            resultsByURL.set(
                normalizeURL(result.url),
                result
            );

        });

        let populated = 0;

        let failed = 0;

        debugAreas.forEach(debugArea => {

            updateProjectLoader(
                debugArea,
                25,
                "Searching for matching JSON information..."
            );

            const result =
                resultsByURL.get(
                    normalizeURL(debugArea.jsonFile)
                );

            if (!result) {

                displayFailedInformation(
                    debugArea,
                    "No matching JSON information was found in localStorage."
                );

                failed++;

                return;

            }

            updateProjectLoader(
                debugArea,
                65,
                "JSON found. Preparing information..."
            );

            if (
                displayStoredInformation(
                    debugArea,
                    result
                )
            ) {

                populated++;

            } else {

                failed++;

            }

        });

        return {

            populated,

            failed,

            total: debugAreas.length

        };

    }

    /* =====================================================
       PROCESS ALL PROJECT CARDS
    ===================================================== */

    async function processProjectCards(cards) {

        if (processing) return;

        if (!Array.isArray(cards)) {

            console.error(
                "[PROJECT DEBUG] INVALID PROJECT CARD ARRAY."
            );

            return;

        }

        if (cards.length === 0) return;

        if (
            lastProcessedCards === cards &&
            Array.isArray(window.ProjectDebugAreas) &&
            window.ProjectDebugAreas.length === cards.length
        ) {

            return;

        }

        processing = true;

        try {

            const debugAreas =
                initializeAllDebugAreas(cards);

            if (debugAreas.length !== cards.length) {

                throw new Error(
                    `Only ${debugAreas.length} HTML debug areas were found for ${cards.length} cards.`
                );

            }

            debugAreas.forEach(debugArea => {

                updateProjectLoader(
                    debugArea,
                    10,
                    "Connecting to project JSON cache..."
                );

            });

            if (status) {

                status.textContent =
                    "Loading project JSON information...";

            }

            const storedInformation =
                await getStoredInformation();

            const results =
                populateDebugAreas(
                    debugAreas,
                    storedInformation
                );

            const valid =
                storedInformation.filter(
                    result => result && result.success === true
                ).length;

            const invalid =
                storedInformation.length - valid;

            if (validCount) {

                validCount.textContent =
                    String(valid);

            }

            if (invalidCount) {

                invalidCount.textContent =
                    String(invalid);

            }

            const verification = cards.map(card => {

                const debugArea =
                    debugAreas.find(
                        item => item.cardNumber === card.cardNumber
                    );

                return {

                    card: card.cardNumber,

                    filename: card.filename,

                    htmlFound: Boolean(debugArea),

                    jsonLoaded:
                        debugArea?.jsonLoaded === true

                };

            });

            console.table(verification);

            if (status) {

                status.textContent =
                    `COMPLETE: ${cards.length} projects | ` +
                    `${debugAreas.length} HTML debug areas | ` +
                    `${results.populated} JSON files displayed | ` +
                    `${results.failed} failed | ` +
                    `${valid} valid JSON files | ` +
                    `${invalid} invalid JSON files.`;

            }

            lastProcessedCards = cards;

            window.dispatchEvent(
                new CustomEvent("projectDebugAreasLoaded", {

                    detail: {

                        cardsProcessed: cards.length,

                        debugAreasCreated: debugAreas.length,

                        populated: results.populated,

                        failed: results.failed,

                        validJSON: valid,

                        invalidJSON: invalid

                    }

                })
            );

        } catch (error) {

            console.error(
                "[PROJECT DEBUG] PROCESSING FAILED:",
                error
            );

            if (Array.isArray(window.ProjectDebugAreas)) {

                window.ProjectDebugAreas.forEach(debugArea => {

                    if (!debugArea.jsonLoaded) {

                        displayFailedInformation(
                            debugArea,
                            error.message
                        );

                    }

                });

            }

            if (status) {

                status.textContent =
                    "Project debug information loading failed.";

            }

        } finally {

            processing = false;

        }

    }

    /* =====================================================
       RECEIVE PROJECT CARDS
    ===================================================== */

    window.addEventListener(
        "projectCardsCreated",
        event => {

            processProjectCards(
                event.detail?.cards
            );

        }
    );

    /* =====================================================
       HANDLE EXISTING PROJECT CARDS
    ===================================================== */

    if (
        window.ProjectCardsReady === true &&
        Array.isArray(window.ProjectCards)
    ) {

        processProjectCards(
            window.ProjectCards
        );

    }

    /* =====================================================
       INITIALIZATION
    ===================================================== */

    console.log(
        "[PROJECT DEBUG] INITIALIZED — HTML-BASED DEBUG AREAS."
    );

})();
