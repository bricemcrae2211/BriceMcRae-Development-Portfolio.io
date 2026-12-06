
"use strict";

/* =========================================================
   ALL PROJECT INFORMATION DEBUG

   PURPOSE:
   01. Receive information from ProjectInformationLoader.
   02. Read every successfully loaded project JSON.
   03. Display one expandable section per JSON file.
   04. Display the complete original JSON.
   05. Display every nested property.
   06. Preserve empty values and arrays.
   07. Display failed JSON files and their errors.
   08. Provide project searching.
   09. Display loading and file counts.
   10. Provide a visibility toggle.

   DATA SOURCE:
   window.ProjectInformationLoader

   DOES NOT:
   - Discover project folders.
   - Fetch JSON files independently.
   - Create project cards.
   - Modify project JSON.
   - Require project cards to exist.

========================================================= */

window.AllProjectInformationDebug = (() => {

    /* =====================================================
       01. SETTINGS
    ===================================================== */

    const SETTINGS = {

        panelId: "allProjectInformation",

        contentId: "allProjectInformationContent",

        countId: "allProjectInformationCount",

        searchId: "projectInformationSearch",

        toggleId: "allProjectInformationToggle",

        storageKey: "projectInformationPageCache"

    };


    /* =====================================================
       02. STATE
    ===================================================== */

    let information = [];

    let loading = false;

    let initialized = false;

    let searchText = "";

    let waitingForProjectSlots = false;


    /* =====================================================
       03. ELEMENT REFERENCES
    ===================================================== */

    let panel;

    let content;

    let count;

    let search;

    let toggle;


    /* =====================================================
       04. CREATE ELEMENT
    ===================================================== */

    function createElement(tag, className, text) {

        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        if (text !== undefined) {
            element.textContent = String(text);
        }

        return element;
    }


    /* =====================================================
       05. INITIALIZE ELEMENTS
    ===================================================== */

    function initializeElements() {

        panel = document.getElementById(
            SETTINGS.panelId
        );

        content = document.getElementById(
            SETTINGS.contentId
        );

        count = document.getElementById(
            SETTINGS.countId
        );

        search = document.getElementById(
            SETTINGS.searchId
        );

        toggle = document.getElementById(
            SETTINGS.toggleId
        );


        if (!panel || !content || !count) {

            console.error(
                "[ALL PROJECT INFORMATION DEBUG] Missing required HTML elements.",
                {
                    panel: !!panel,
                    content: !!content,
                    count: !!count
                }
            );

            return false;
        }

        return true;
    }


    /* =====================================================
       06. UPDATE COUNTS
    ===================================================== */

    function updateCounts() {

        const successful = information.filter(
            item => item.success
        ).length;

        const failed = information.filter(
            item => !item.success
        ).length;

        count.textContent =
            `${information.length} files | ` +
            `${successful} successful | ` +
            `${failed} failed`;

    }


    /* =====================================================
       07. DISPLAY STATUS
    ===================================================== */

    function displayStatus(message, type = "info") {

        content.replaceChildren();

        content.appendChild(
            createElement(
                "div",
                `all-project-information-status ${type}`,
                message
            )
        );

        updateCounts();

    }


    /* =====================================================
       08. FORMAT VALUES
    ===================================================== */

    function getType(value) {

        if (value === null) return "null";

        if (Array.isArray(value)) {
            return `Array [${value.length}]`;
        }

        if (typeof value === "object") {
            return `Object [${Object.keys(value).length}]`;
        }

        return typeof value;

    }


    function formatPrimitive(value) {

        if (typeof value === "string") {
            return JSON.stringify(value);
        }

        if (value === null) {
            return "null";
        }

        return String(value);

    }


    /* =====================================================
       09. RENDER COMPLETE JSON
    ===================================================== */

    function renderJSON(value, parent, depth = 0) {

        /* -----------------------------------------
           PRIMITIVE VALUES
        ----------------------------------------- */

        if (
            value === null ||
            typeof value !== "object"
        ) {

            parent.appendChild(
                createElement(
                    "div",
                    "all-project-json-value",
                    formatPrimitive(value)
                )
            );

            return;
        }


        /* -----------------------------------------
           OBJECT / ARRAY ENTRIES
        ----------------------------------------- */

        const entries = Array.isArray(value)
            ? value.map((item, index) => [index, item])
            : Object.entries(value);


        /* -----------------------------------------
           EMPTY OBJECT / ARRAY
        ----------------------------------------- */

        if (entries.length === 0) {

            parent.appendChild(
                createElement(
                    "div",
                    "all-project-json-empty",
                    Array.isArray(value)
                        ? "[] EMPTY ARRAY"
                        : "{} EMPTY OBJECT"
                )
            );

            return;
        }


        /* -----------------------------------------
           RECURSIVE PROPERTY RENDERING
        ----------------------------------------- */

        for (const [key, childValue] of entries) {

            const entry = createElement(
                "details",
                "all-project-json-entry"
            );

            entry.open = depth === 0;


            const summary = createElement(
                "summary",
                "all-project-json-summary"
            );


            summary.appendChild(
                createElement(
                    "span",
                    "all-project-json-key",
                    Array.isArray(value)
                        ? `[${key}]`
                        : key
                )
            );


            summary.appendChild(
                createElement(
                    "span",
                    "all-project-json-type",
                    getType(childValue)
                )
            );


            entry.appendChild(summary);


            const childContainer = createElement(
                "div",
                "all-project-json-child"
            );


            renderJSON(
                childValue,
                childContainer,
                depth + 1
            );


            entry.appendChild(childContainer);

            parent.appendChild(entry);

        }

    }


    /* =====================================================
       10. CREATE ONE FILE INFORMATION SECTION
    ===================================================== */

    function createFileSection(item, index) {

        const section = createElement(
            "section",
            "all-project-information-file"
        );


        /* -----------------------------------------
           FILE HEADER
        ----------------------------------------- */

        const details = createElement(
            "details",
            "all-project-information-details"
        );

        details.open = false;


        const summary = createElement(
            "summary",
            "all-project-information-header"
        );


        summary.appendChild(
            createElement(
                "strong",
                "all-project-information-filename",
                `${index + 1}. ${item.filename || "Unknown filename"}`
            )
        );


        summary.appendChild(
            createElement(
                "span",
                item.success
                    ? "all-project-information-success"
                    : "all-project-information-failure",
                item.success ? "SUCCESS" : "FAILED"
            )
        );


        details.appendChild(summary);


        /* -----------------------------------------
           FILE METADATA
        ----------------------------------------- */

        const metadata = createElement(
            "div",
            "all-project-information-metadata"
        );


        const metadataRows = [

            ["Filename", item.filename],

            ["Folder", item.folder],

            ["URL", item.url],

            ["Status", item.success ? "Successful" : "Failed"]

        ];


        metadataRows.forEach(([label, value]) => {

            const row = createElement(
                "div",
                "all-project-information-metadata-row"
            );

            row.appendChild(
                createElement("strong", "", `${label}: `)
            );

            row.appendChild(
                createElement(
                    "span",
                    "",
                    value ?? "Not supplied"
                )
            );

            metadata.appendChild(row);

        });


        section.appendChild(metadata);


        /* -----------------------------------------
           FAILED FILE
        ----------------------------------------- */

        if (!item.success) {

            metadata.appendChild(
                createElement(
                    "div",
                    "all-project-information-error",
                    `ERROR: ${item.error || "Unknown error"}`
                )
            );

            details.appendChild(section);

            section.appendChild(details);

            return section;
        }


        /* -----------------------------------------
           COMPLETE JSON INFORMATION
        ----------------------------------------- */

        const heading = createElement(
            "h3",
            "all-project-information-json-title",
            "Complete JSON Information"
        );


        const jsonContainer = createElement(
            "div",
            "all-project-information-json"
        );


        renderJSON(
            item.information,
            jsonContainer
        );


        details.appendChild(metadata);

        details.appendChild(heading);

        details.appendChild(jsonContainer);

        section.appendChild(details);


        return section;

    }


    /* =====================================================
       11. SEARCH PROJECT FILES
    ===================================================== */

    function matchesSearch(item) {

        if (!searchText) {
            return true;
        }


        const searchable = [

            item.filename,

            item.folder,

            item.url,

            item.error,

            item.information === null
                ? "null"
                : JSON.stringify(item.information)

        ].join(" ").toLowerCase();


        return searchable.includes(
            searchText.toLowerCase()
        );

    }


    /* =====================================================
       12. DISPLAY ALL PROJECT INFORMATION
    ===================================================== */

    function render() {

        if (!content) {
            return;
        }


        if (loading) {

            displayStatus(
                "Loading all project JSON files..."
            );

            return;
        }


        if (information.length === 0) {

            displayStatus(
                "0 project files loaded. Waiting for ProjectInformationLoader."
            );

            return;
        }


        content.replaceChildren();


        const filtered = information.filter(
            matchesSearch
        );


        updateCounts();


        if (filtered.length === 0) {

            displayStatus(
                "No project files match your search."
            );

            return;
        }


        filtered.forEach(item => {

            const index = information.indexOf(item);

            content.appendChild(
                createFileSection(item, index)
            );

        });


        console.log(
            "[ALL PROJECT INFORMATION DEBUG] DISPLAYED:",
            {
                total: information.length,
                visible: filtered.length
            }
        );

    }


    /* =====================================================
       13. RECEIVE LOADED INFORMATION
    ===================================================== */

    function setInformation(results) {

        if (!Array.isArray(results)) {

            console.error(
                "[ALL PROJECT INFORMATION DEBUG] Invalid information array.",
                results
            );

            return;
        }


        information = results.slice();

        loading = false;


        console.log(
            "[ALL PROJECT INFORMATION DEBUG] RECEIVED:",
            information
        );


        render();

    }


    /* =====================================================
       14. READ DIRECTLY FROM PROJECT INFORMATION LOADER
    ===================================================== */

    function loadFromInformationLoader() {

        if (window.ProjectSlotsReady !== true) {

            loading = true;
            render();

            if (!waitingForProjectSlots) {

                waitingForProjectSlots = true;

                window.addEventListener(
                    "projectSlotsCreated",
                    handleProjectSlotsCreated,
                    { once: true }
                );

                window.addEventListener(
                    "projectSlotsCreationFailed",
                    handleProjectSlotsCreationFailed,
                    { once: true }
                );

            }

            return;

        }

        waitingForProjectSlots = false;

        const loader = window.ProjectInformationLoader;


        if (!loader) {

            console.error(
                "[ALL PROJECT INFORMATION DEBUG] ProjectInformationLoader is missing."
            );

            displayStatus(
                "ProjectInformationLoader is not available.",
                "error"
            );

            return;
        }


        const loaded = loader.getLoadedInformation();


        if (loaded.length > 0) {

            setInformation(loaded);

            return;
        }


        const stored = loader.getStoredInformation();


        if (
            stored &&
            Array.isArray(stored.information)
        ) {

            setInformation(
                stored.information
            );

            return;
        }


        if (loader.isLoading()) {

            loading = true;

            render();

            return;
        }


        loading = true;

        render();


        loader.loadAll().then(cache => {

            if (
                !cache ||
                !Array.isArray(cache.information)
            ) {

                loading = false;

                displayStatus(
                    "ProjectInformationLoader could not load project information.",
                    "error"
                );

                return;
            }


            setInformation(
                cache.information
            );

        }).catch(error => {

            loading = false;

            displayStatus(
                error.message,
                "error"
            );

        });

    }

    function handleProjectSlotsCreated() {

        waitingForProjectSlots = false;
        loadFromInformationLoader();

    }

    function handleProjectSlotsCreationFailed(event) {

        waitingForProjectSlots = false;
        loading = false;

        const message =
            event.detail?.message ||
            "Project slots could not be created.";

        displayStatus(message, "error");

    }


    /* =====================================================
       15. SEARCH INPUT
    ===================================================== */

    function initializeSearch() {

        if (!search) {
            return;
        }


        search.addEventListener(
            "input",
            event => {

                searchText = event.target.value;

                render();

            }
        );

    }


    /* =====================================================
       16. VISIBILITY TOGGLE
    ===================================================== */

    function initializeToggle() {

        if (!toggle) {

            panel.hidden = false;

            return;
        }


        panel.hidden = false;


        toggle.addEventListener(
            "click",
            () => {

                panel.hidden = !panel.hidden;

                toggle.setAttribute(
                    "aria-expanded",
                    String(!panel.hidden)
                );

            }
        );

    }


    /* =====================================================
       17. INITIALIZATION
    ===================================================== */

    function initialize() {

        if (initialized) {
            return;
        }

        initialized = true;


        if (!initializeElements()) {
            return;
        }


        initializeSearch();

        initializeToggle();


        loading = true;

        render();


        loadFromInformationLoader();


        console.log(
            "[ALL PROJECT INFORMATION DEBUG] INITIALIZED."
        );

    }


    /* =====================================================
       18. PUBLIC API
    ===================================================== */

    return Object.freeze({

        initialize,

        render,

        setInformation,

        loadFromInformationLoader,

        getInformation() {
            return information.slice();
        },

        getTotalFiles() {
            return information.length;
        }

    });

})();


/* =========================================================
   19. START
========================================================= */

function startAllProjectInformationDebug() {

    if (document.getElementById("allProjectInformation")) {
        window.AllProjectInformationDebug.initialize();
        return;
    }

    window.addEventListener(
        "allProjectInformationLoaded",
        () => window.AllProjectInformationDebug.initialize(),
        { once: true }
    );

}

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        startAllProjectInformationDebug,
        { once: true }
    );

} else {

    startAllProjectInformationDebug();

}
