
"use strict";

/* =========================================================
   ALL PROJECT INFORMATION DISPLAY

   RESPONSIBILITIES:
   01. Wait for the existing ProjectLoader.
   02. Wait for automatic project discovery.
   03. Retrieve verified JSON file URLs.
   04. Fetch each JSON file.
   05. Read all project information.
   06. Display information separately by project and JSON file.
   07. Make project information expandable and collapsible.
   08. Display nested objects and arrays.
   09. Display loading and error information.
   10. Search all displayed project information.

   DOES NOT:
   - Start or restart project discovery.
   - Create project card iframes.
   - Modify existing project cards.
   - Modify project JSON files.
   - Save project information.
   - Change ProjectLoader.
========================================================= */

(() => {

    /* =====================================================
       SETTINGS
    ===================================================== */

    const SETTINGS = Object.freeze({

        PANEL_ID: "allProjectInformation",

        CONTENT_ID: "allProjectInformationContent",

        SEARCH_ID: "projectInformationSearch",

        COUNT_ID: "allProjectInformationCount",

        CHECK_INTERVAL: 100,

        CACHE: "no-store"

    });


    /* =====================================================
       PRIVATE STATE
    ===================================================== */

    let initializationStarted = false;

    let initializationPromise = null;

    let loadedProjectInformation = [];

    let searchText = "";


    /* =====================================================
       CREATE ELEMENT
    ===================================================== */

    function createElement(tag, className, text) {

        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        if (text !== undefined && text !== null) {
            element.textContent = String(text);
        }

        return element;
    }


    /* =====================================================
       FORMAT PROPERTY NAMES
    ===================================================== */

    function formatPropertyName(name) {

        return String(name)
            .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
            .replace(/[_-]+/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .replace(/\b\w/g, character =>
                character.toUpperCase()
            );
    }


    /* =====================================================
       FORMAT VALUES
    ===================================================== */

    function formatValue(value) {

        if (value === null) {
            return "null";
        }

        if (value === undefined) {
            return "undefined";
        }

        if (typeof value === "boolean") {
            return value ? "True" : "False";
        }

        if (typeof value === "string") {
            return value;
        }

        if (typeof value === "number") {
            return String(value);
        }

        return String(value);
    }


    /* =====================================================
       RENDER JSON VALUE

       Supports:
       - Strings
       - Numbers
       - Booleans
       - Null
       - Objects
       - Nested objects
       - Arrays
       - Arrays containing objects
    ===================================================== */

    function renderJSONValue(value) {

        // Primitive values.
        if (
            value === null ||
            typeof value !== "object"
        ) {

            return createElement(
                "div",
                "projectInformationValue",
                formatValue(value)
            );
        }


        // Arrays.
        if (Array.isArray(value)) {

            const container = createElement(
                "div",
                "projectInformationArray"
            );


            if (value.length === 0) {

                container.appendChild(
                    createElement(
                        "div",
                        "projectInformationEmpty",
                        "Empty array"
                    )
                );

                return container;
            }


            value.forEach((item, index) => {

                const itemContainer = createElement(
                    "div",
                    "projectInformationArrayItem"
                );


                itemContainer.appendChild(
                    createElement(
                        "div",
                        "projectInformationArrayIndex",
                        "Item " + (index + 1)
                    )
                );


                itemContainer.appendChild(
                    renderJSONValue(item)
                );


                container.appendChild(itemContainer);

            });


            return container;
        }


        // Objects.
        const container = createElement(
            "div",
            "projectInformationObject"
        );


        const entries = Object.entries(value);


        if (entries.length === 0) {

            container.appendChild(
                createElement(
                    "div",
                    "projectInformationEmpty",
                    "Empty object"
                )
            );

            return container;
        }


        entries.forEach(([key, item]) => {

            const property = createElement(
                "div",
                "projectInformationProperty"
            );


            const label = createElement(
                "div",
                "projectInformationLabel",
                formatPropertyName(key)
            );


            const propertyContent = createElement(
                "div",
                "projectInformationPropertyContent"
            );


            propertyContent.appendChild(
                renderJSONValue(item)
            );


            property.appendChild(label);

            property.appendChild(propertyContent);

            container.appendChild(property);

        });


        return container;
    }


    /* =====================================================
       WAIT FOR PROJECT LOADER
    ===================================================== */

    async function waitForProjectLoader() {

        const maximumWait = 30000;

        const startTime = Date.now();


        while (!window.ProjectLoader) {

            if (
                Date.now() - startTime >= maximumWait
            ) {

                throw new Error(
                    "ProjectLoader was not available after 30 seconds."
                );
            }


            await new Promise(resolve =>
                setTimeout(
                    resolve,
                    SETTINGS.CHECK_INTERVAL
                )
            );
        }


        return window.ProjectLoader;
    }


    /* =====================================================
       WAIT FOR AUTOMATIC DISCOVERY
    ===================================================== */

    async function waitForDiscovery(loader) {

        const maximumWait = 120000;

        const startTime = Date.now();


        while (true) {

            if (loader.getScanError()) {

                throw new Error(
                    "Project discovery failed: " +
                    loader.getScanError()
                );
            }


            if (loader.isScanCompleted()) {

                return loader.getDiscoveredProjectFiles();
            }


            if (
                Date.now() - startTime >= maximumWait
            ) {

                throw new Error(
                    "Timed out waiting for project discovery."
                );
            }


            await new Promise(resolve =>
                setTimeout(
                    resolve,
                    SETTINGS.CHECK_INTERVAL
                )
            );
        }
    }


    /* =====================================================
       LOAD JSON FILE
    ===================================================== */

    async function loadJSONFile(file) {

        const response = await fetch(file.url, {

            method: "GET",

            cache: SETTINGS.CACHE

        });


        if (!response.ok) {

            throw new Error(
                "HTTP " + response.status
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


        return await response.json();
    }


    /* =====================================================
       GET PROJECT NAME
    ===================================================== */

    function getProjectName(file) {

        return String(file.folder || "")
            .split("/")
            .filter(Boolean)
            .pop() || "Unknown Project";
    }


    /* =====================================================
       CREATE EXPANDABLE PROJECT INFORMATION CARD

       Each JSON file gets its own dropdown.

       Clicking the heading expands the JSON information.
       Clicking it again collapses the JSON information.
    ===================================================== */

    function createProjectInformationCard(file, data) {

        const card = createElement(
            "details",
            "projectInformationCard"
        );


        // Expandable heading.
        const header = createElement(
            "summary",
            "projectInformationCardHeader"
        );


        header.appendChild(
            createElement(
                "h3",
                "projectInformationProjectName",
                getProjectName(file)
            )
        );


        header.appendChild(
            createElement(
                "div",
                "projectInformationFilename",
                file.filename
            )
        );


        card.appendChild(header);


        // Expandable content.
        const cardContent = createElement(
            "div",
            "projectInformationCardContent"
        );


        // JSON file URL.
        const urlContainer = createElement(
            "div",
            "projectInformationFileURL"
        );


        urlContainer.appendChild(
            createElement(
                "strong",
                "",
                "JSON FILE URL"
            )
        );


        const url = createElement(
            "p",
            "",
            file.url
        );


        url.style.overflowWrap = "anywhere";

        urlContainer.appendChild(url);

        cardContent.appendChild(urlContainer);


        // Actual project information.
        const information = createElement(
            "div",
            "projectInformationCardBody"
        );


        information.appendChild(
            createElement(
                "h4",
                "projectInformationSectionTitle",
                "PROJECT INFORMATION"
            )
        );


        if (
            data === null ||
            typeof data !== "object"
        ) {

            information.appendChild(
                renderJSONValue(data)
            );

        } else if (Array.isArray(data)) {

            information.appendChild(
                renderJSONValue(data)
            );

        } else {

            Object.entries(data).forEach(([key, value]) => {

                const property = createElement(
                    "div",
                    "projectInformationMainProperty"
                );


                property.appendChild(
                    createElement(
                        "h5",
                        "projectInformationMainLabel",
                        formatPropertyName(key)
                    )
                );


                property.appendChild(
                    renderJSONValue(value)
                );


                information.appendChild(property);

            });

        }


        cardContent.appendChild(information);

        card.appendChild(cardContent);

        return card;
    }


    /* =====================================================
       CREATE ERROR CARD
    ===================================================== */

    function createErrorCard(file, error) {

        const card = createElement(
            "details",
            "projectInformationCard projectInformationError"
        );


        const header = createElement(
            "summary",
            "projectInformationCardHeader"
        );


        header.appendChild(
            createElement(
                "h3",
                "",
                getProjectName(file)
            )
        );


        header.appendChild(
            createElement(
                "div",
                "projectInformationFilename",
                file.filename + " - FAILED"
            )
        );


        card.appendChild(header);


        const content = createElement(
            "div",
            "projectInformationCardContent"
        );


        content.appendChild(
            createElement(
                "p",
                "",
                "Unable to load this project JSON file."
            )
        );


        content.appendChild(
            createElement(
                "p",
                "",
                error.message
            )
        );


        const url = createElement(
            "p",
            "",
            file.url
        );


        url.style.overflowWrap = "anywhere";

        content.appendChild(url);

        card.appendChild(content);

        return card;
    }


    /* =====================================================
       SEARCH PROJECT INFORMATION
    ===================================================== */

    function matchesSearch(file) {

        if (!searchText) {
            return true;
        }


        let jsonText = "";


        if (file.success) {

            try {

                jsonText = JSON.stringify(file.data);

            } catch {

                jsonText = "";
            }
        }


        const searchableInformation = [

            getProjectName(file),

            file.filename,

            file.folder,

            file.url,

            file.success
                ? jsonText
                : file.error.message

        ].join(" ").toLowerCase();


        return searchableInformation.includes(
            searchText.toLowerCase()
        );
    }


    /* =====================================================
       UPDATE PROJECT COUNT
    ===================================================== */

    function updateProjectCount(files) {

        const count = document.getElementById(
            SETTINGS.COUNT_ID
        );


        if (!count) {
            return;
        }


        const projects = new Set(
            files.map(file =>
                getProjectName(file)
            )
        );


        count.textContent =
            projects.size +
            (projects.size === 1 ? " project" : " projects");
    }


    /* =====================================================
       DISPLAY FILTERED PROJECT INFORMATION
    ===================================================== */

    function displayFilteredProjectInformation() {

        const content = document.getElementById(
            SETTINGS.CONTENT_ID
        );


        if (!content) {
            return;
        }


        content.replaceChildren();


        const filteredFiles =
            loadedProjectInformation.filter(matchesSearch);


        updateProjectCount(filteredFiles);


        if (!loadedProjectInformation.length) {

            content.appendChild(
                createElement(
                    "p",
                    "projectInformationEmpty",
                    "No verified project JSON files were found."
                )
            );

            return;
        }


        if (!filteredFiles.length) {

            content.appendChild(
                createElement(
                    "p",
                    "projectInformationEmpty",
                    "No project information matches your search."
                )
            );

            return;
        }


        // Summary.
        const summary = createElement(
            "div",
            "projectInformationSummary"
        );


        summary.appendChild(
            createElement(
                "h3",
                "",
                "Discovered Project Information"
            )
        );


        summary.appendChild(
            createElement(
                "p",
                "",
                "Displaying " +
                filteredFiles.length +
                " of " +
                loadedProjectInformation.length +
                " JSON files."
            )
        );


        content.appendChild(summary);


        // Project information cards.
        const cardsContainer = createElement(
            "div",
            "projectInformationCards"
        );


        content.appendChild(cardsContainer);


        let successfulFiles = 0;

        let failedFiles = 0;


        filteredFiles.forEach(file => {

            if (file.success) {

                cardsContainer.appendChild(
                    createProjectInformationCard(
                        file,
                        file.data
                    )
                );

                successfulFiles++;

            } else {

                cardsContainer.appendChild(
                    createErrorCard(
                        file,
                        file.error
                    )
                );

                failedFiles++;
            }

        });


        // Final summary.
        const footer = createElement(
            "div",
            "projectInformationLoadingSummary"
        );


        footer.appendChild(
            createElement(
                "p",
                "",
                "PROJECT JSON FILES LOADED: " +
                successfulFiles
            )
        );


        footer.appendChild(
            createElement(
                "p",
                "",
                "FAILED JSON FILES: " +
                failedFiles
            )
        );


        content.appendChild(footer);
    }


    /* =====================================================
       DISPLAY PROJECT INFORMATION
    ===================================================== */

    async function displayProjectInformation(
        content,
        projectFiles
    ) {

        content.replaceChildren();

        loadedProjectInformation = [];


        if (!projectFiles.length) {

            content.appendChild(
                createElement(
                    "p",
                    "projectInformationEmpty",
                    "No verified project JSON files were found."
                )
            );

            updateProjectCount([]);

            return;
        }


        content.appendChild(
            createElement(
                "p",
                "projectInformationLoading",
                "Reading project JSON information..."
            )
        );


        // Read each discovered JSON file.
        for (const file of projectFiles) {

            try {

                const data = await loadJSONFile(file);


                loadedProjectInformation.push({

                    ...file,

                    data: data,

                    success: true,

                    error: null

                });


            } catch (error) {

                console.error(
                    "Project JSON loading failed:",
                    file.url,
                    error
                );


                loadedProjectInformation.push({

                    ...file,

                    data: null,

                    success: false,

                    error: error

                });
            }
        }


        // Display information using current search.
        displayFilteredProjectInformation();


        console.log(
            "ALL PROJECT INFORMATION DISPLAY COMPLETED",
            {
                discoveredFiles: projectFiles.length,

                successfulFiles:
                    loadedProjectInformation.filter(
                        file => file.success
                    ).length,

                failedFiles:
                    loadedProjectInformation.filter(
                        file => !file.success
                    ).length
            }
        );
    }


    /* =====================================================
       INITIALIZE SEARCH
    ===================================================== */

    function initializeSearch() {

        const search = document.getElementById(
            SETTINGS.SEARCH_ID
        );


        if (!search) {

            console.error(
                "Project information search input was not found."
            );

            return;
        }


        search.addEventListener("input", () => {

            searchText = search.value.trim();

            displayFilteredProjectInformation();

        });
    }


    /* =====================================================
       MAIN LOADER
    ===================================================== */

    async function loadProjectInformation() {

        const panel = document.getElementById(
            SETTINGS.PANEL_ID
        );


        if (!panel) {

            console.error(
                "All Project Information panel was not found."
            );

            return;
        }


        const content = document.getElementById(
            SETTINGS.CONTENT_ID
        );


        if (!content) {

            console.error(
                "All Project Information content container was not found."
            );

            return;
        }


        content.textContent =
            "Waiting for project discovery...";


        try {

            // Access existing scanner.
            const loader = await waitForProjectLoader();


            // Wait for automatic discovery.
            const projectFiles = await waitForDiscovery(loader);


            // Display actual JSON information.
            await displayProjectInformation(
                content,
                projectFiles
            );


        } catch (error) {

            content.textContent =
                "Failed to load project information: " +
                error.message;


            console.error(
                "ALL PROJECT INFORMATION ERROR:",
                error
            );
        }
    }


    /* =====================================================
       INITIALIZATION
    ===================================================== */

    function initialize() {

        if (initializationStarted) {
            return initializationPromise;
        }


        initializationStarted = true;


        // Initialize search.
        initializeSearch();


        // Load project information.
        initializationPromise =
            loadProjectInformation();


        return initializationPromise;
    }


    /* =====================================================
       WAIT FOR PANEL
    ===================================================== */

    if (
        document.getElementById(SETTINGS.PANEL_ID)
    ) {

        initialize();

    } else {

        window.addEventListener(
            "allProjectInformationLoaded",
            initialize,
            { once: true }
        );

    }

})();
