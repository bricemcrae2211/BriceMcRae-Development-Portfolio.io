
"use strict";

/* =========================================================
   PROJECT CARD DATA

   PURPOSE:
   01. Identify this card's exact JSON URL.
   02. Fetch the actual JSON file directly.
   03. Read the latest JSON information.
   04. Match information using the exact URL assigned
       by ProjectSlotMaker.
   05. Fill the card's existing HTML fields.
   06. Fill tags and platforms.
   07. Fill project links.
   08. Update card metadata.
   09. Hide empty information sections.
   10. Notify other card scripts when loading completes.

   DATA SOURCE:
   Actual project JSON files.

   IMPORTANT:
   - NO projectInformationPageCache.
   - NO localStorage.
   - NO sessionStorage.
   - NO cached project information.
   - NO filename-only matching.
   - NO project-name matching.
   - NO GitHub API.
   - NO project image loading.
   - NO directory discovery.

   JSON IDENTIFICATION:
   ProjectSlotMaker supplies:
   iframe.dataset.projectPath

   Each card fetches ONLY its assigned JSON URL.

   FETCH:
   cache: no-store
========================================================= */

(() => {

    /* =====================================================
       SETTINGS
    ===================================================== */

    const SETTINGS = Object.freeze({

        MAX_ATTEMPTS: 80,

        RETRY_DELAY: 250,

        FETCH_CACHE: "no-store"

    });


    /* =====================================================
       ELEMENT REFERENCES
    ===================================================== */

    const card = document.querySelector(
        "[data-project-card]"
    );

    if (!card) {

        console.error(
            "[ProjectCardData] Card element not found."
        );

        return;

    }


    /* =====================================================
       PRIVATE STATE
    ===================================================== */

    let loaded = false;

    let loading = false;

    let attempts = 0;

    let retryTimer = null;

    let loadedProject = null;

    let loadedRecord = null;


    /* =====================================================
       PATH HELPERS
    ===================================================== */

    function normalizeURL(value) {

        if (
            typeof value !== "string" ||
            !value.trim()
        ) {
            return "";
        }

        try {

            const url = new URL(
                value.trim(),
                document.baseURI
            );

            if (
                url.protocol !== "http:" &&
                url.protocol !== "https:"
            ) {
                return "";
            }

            url.hash = "";

            return url.href;

        } catch (error) {

            console.error(
                "[ProjectCardData] Invalid JSON URL.",
                value,
                error
            );

            return "";

        }

    }


    function getFilename(value) {

        const url = normalizeURL(value);

        if (!url) {
            return "";
        }

        try {

            return new URL(url)
                .pathname
                .split("/")
                .pop() || "";

        } catch {

            return "";

        }

    }


    /* =====================================================
       IDENTIFY THIS CARD'S JSON FILE

       ProjectSlotMaker supplies the exact URL.

       Priority:
       01. Card iframe.
       02. Project group.
       03. Card container.

       No filename matching.
    ===================================================== */

    function getCardJSONFile() {

        try {

            const frame = window.frameElement;

            if (!frame) {

                console.error(
                    "[ProjectCardData] This page is not inside a project iframe."
                );

                return "";

            }

            const wrapper = frame.closest(
                ".projectGroup"
            );

            const cardContainer = frame.closest(
                ".projectCardContainer"
            );

            const candidates = [

                frame.dataset.projectPath,

                frame.dataset.jsonPath,

                frame.dataset.jsonFile,

                wrapper?.dataset.projectPath,

                wrapper?.dataset.jsonFile,

                cardContainer?.dataset.projectPath

            ];

            for (const candidate of candidates) {

                const normalized = normalizeURL(candidate);

                if (normalized) {
                    return normalized;
                }

            }

            console.error(
                "[ProjectCardData] No JSON URL was assigned to this card.",
                {
                    frameDataset: {
                        ...frame.dataset
                    },

                    wrapperDataset: wrapper
                        ? { ...wrapper.dataset }
                        : null,

                    cardContainerDataset: cardContainer
                        ? { ...cardContainer.dataset }
                        : null
                }
            );

            return "";

        } catch (error) {

            console.error(
                "[ProjectCardData] Could not identify card JSON file.",
                error
            );

            return "";

        }

    }


    /* =====================================================
       VALUE HELPERS
    ===================================================== */

    function getNestedValue(object, path) {

        return path.split(".").reduce(
            (current, key) => {

                if (
                    current === null ||
                    current === undefined ||
                    typeof current !== "object"
                ) {
                    return undefined;
                }

                return current[key];

            },
            object
        );

    }


    function toText(value) {

        if (
            value === null ||
            value === undefined
        ) {
            return "";
        }

        if (typeof value === "string") {
            return value;
        }

        if (
            typeof value === "number" ||
            typeof value === "boolean"
        ) {
            return String(value);
        }

        if (Array.isArray(value)) {

            return value
                .map(toText)
                .filter(Boolean)
                .join(", ");

        }

        if (typeof value === "object") {

            return Object.entries(value)
                .map(([key, item]) => {

                    const text = toText(item);

                    return text
                        ? `${key}: ${text}`
                        : "";

                })
                .filter(Boolean)
                .join("\n");

        }

        return "";

    }


    /* =====================================================
       FETCH THE ACTUAL PROJECT JSON

       Every card fetches its own assigned JSON file.

       NO CACHE STORAGE.
       NO SHARED CACHE.
       NO LOCALSTORAGE.

       cache: no-store requests the current server file
       instead of relying on the browser's HTTP cache.
    ===================================================== */

    async function fetchProjectJSON(jsonURL) {

        console.log(
            "[ProjectCardData] FETCHING PROJECT JSON:",
            jsonURL
        );

        const response = await fetch(jsonURL, {

            method: "GET",

            cache: SETTINGS.FETCH_CACHE,

            headers: {

                "Accept": "application/json"

            }

        });

        if (!response.ok) {

            throw new Error(
                `JSON request failed. HTTP ${response.status}: ${jsonURL}`
            );

        }

        const contentType =
            response.headers.get("content-type") || "";

        if (
            contentType.includes("text/html") ||
            contentType.includes("application/xhtml+xml")
        ) {

            throw new Error(
                "The server returned HTML instead of project JSON: " +
                jsonURL
            );

        }

        const project = await response.json();

        if (
            !project ||
            typeof project !== "object" ||
            Array.isArray(project)
        ) {

            throw new Error(
                "Project JSON must contain a valid object: " +
                jsonURL
            );

        }

        console.log(
            "[ProjectCardData] PROJECT JSON FETCH SUCCESSFUL:",
            jsonURL
        );

        return project;

    }


    /* =====================================================
       PROJECT FIELD ALIASES
    ===================================================== */

    const FIELD_ALIASES = {

        projectTitle: [
            "projectTitle",
            "title",
            "name"
        ],

        shortDescription: [
            "shortDescription",
            "description.short",
            "description",
            "short_description"
        ],

        multiplayer: [
            "multiplayer",
            "multiplayerInformation"
        ],

        platforms: [
            "platforms",
            "supportedPlatforms"
        ],

        projectCategory: [
            "projectCategory",
            "category"
        ],

        genre: [
            "genre",
            "gameGenre"
        ],

        subgenre: [
            "subgenre",
            "gameSubgenre"
        ],

        type: [
            "type",
            "gameType"
        ],

        perspective: [
            "perspective",
            "gamePerspective"
        ],

        gameMode: [
            "gameMode"
        ],

        ageRating: [
            "ageRating",
            "rating"
        ],

        engine: [
            "engine",
            "gameEngine"
        ],

        engineVersion: [
            "engineVersion"
        ],

        status: [
            "status",
            "projectStatus"
        ],

        releaseStatus: [
            "releaseStatus"
        ],

        languages: [
            "languages",
            "programmingLanguages"
        ],

        technologies: [
            "technologies",
            "tools"
        ],

        role: [
            "role",
            "yourRole"
        ],

        teamSize: [
            "teamSize"
        ],

        startDate: [
            "startDate"
        ],

        endDate: [
            "endDate",
            "completionDate"
        ],

        projectId: [
            "projectId"
        ],

        technicalPerformance: [
            "technicalPerformance"
        ],

        developmentAdditional: [
            "developmentAdditional"
        ],

        developmentUpdates: [
            "developmentUpdates"
        ],

        minimumRequirements: [
            "minimumRequirements",
            "systemRequirements.minimum"
        ],

        recommendedRequirements: [
            "recommendedRequirements",
            "systemRequirements.recommended"
        ],

        additionalInformation: [
            "additionalInformation"
        ],

        musicCredits: [
            "musicCredits"
        ]

    };


    /* =====================================================
       GET PROJECT FIELD
    ===================================================== */

    function getField(project, fieldName) {

        const aliases =
            FIELD_ALIASES[fieldName] || [fieldName];

        for (const alias of aliases) {

            const value = getNestedValue(
                project,
                alias
            );

            if (
                value !== undefined &&
                value !== null &&
                value !== ""
            ) {

                return value;

            }

        }

        return undefined;

    }


    /* =====================================================
       FILL TEXT FIELDS
    ===================================================== */

    function fillTextFields(project) {

        Object.keys(FIELD_ALIASES).forEach(fieldName => {

            const elements = card.querySelectorAll(
                `[data-project-field="${fieldName}"]`
            );

            const value = toText(
                getField(project, fieldName)
            );

            elements.forEach(element => {

                element.textContent = value;

                if (element.tagName !== "A") {

                    element.hidden = !value;

                }

            });

        });

    }


    /* =====================================================
       FILL TAGS
    ===================================================== */

    function fillTags(project) {

        const container = card.querySelector(
            '[data-project-field="tags"]'
        );

        if (!container) {
            return;
        }

        container.replaceChildren();

        const tags =
            project.gameTags ??
            project.tags ??
            project.projectTags ??
            [];

        const list = Array.isArray(tags)
            ? tags
            : typeof tags === "string"
                ? tags.split(",")
                : [];

        list.forEach(tag => {

            const text = toText(tag).trim();

            if (!text) {
                return;
            }

            const element =
                document.createElement("span");

            element.className = "project-tag";

            element.textContent = text;

            container.appendChild(element);

        });

        container.hidden =
            container.children.length === 0;

    }


    /* =====================================================
       FILL PLATFORMS
    ===================================================== */

    function fillPlatforms(project) {

        const container = card.querySelector(
            '[data-project-field="platforms"]'
        );

        if (!container) {
            return;
        }

        container.replaceChildren();

        const platforms = getField(
            project,
            "platforms"
        );

        const list = Array.isArray(platforms)
            ? platforms
            : typeof platforms === "string"
                ? platforms.split(",")
                : [];

        list.forEach(platform => {

            const text = toText(platform).trim();

            if (!text) {
                return;
            }

            const element =
                document.createElement("span");

            element.className = "platform-item";

            element.textContent = text;

            container.appendChild(element);

        });

        container.hidden =
            container.children.length === 0;

    }


    /* =====================================================
       PROJECT LINKS
    ===================================================== */

    const LINK_ALIASES = {

        itchURL: [
            "itchURL",
            "itchLink",
            "storeLink"
        ],

        githubURL: [
            "githubURL",
            "githubLink"
        ],

        websiteURL: [
            "websiteURL",
            "websiteLink"
        ],

        downloadURL: [
            "downloadURL",
            "downloadLink"
        ],

        videoURL: [
            "videoURL",
            "videoLink"
        ],

        documentationURL: [
            "documentationURL",
            "documentationLink"
        ],

        demoURL: [
            "demoURL",
            "demoLink"
        ]

    };


    function fillLinks(project) {

        Object.entries(LINK_ALIASES).forEach(
            ([fieldName, aliases]) => {

                const link = card.querySelector(
                    `[data-project-field="${fieldName}"]`
                );

                if (!link) {
                    return;
                }

                let value;

                for (const alias of aliases) {

                    value = getNestedValue(
                        project,
                        alias
                    );

                    if (
                        value !== undefined &&
                        value !== null &&
                        value !== ""
                    ) {
                        break;
                    }

                }

                const url = toText(value).trim();

                link.hidden = true;

                link.removeAttribute("href");

                if (!url) {
                    return;
                }

                try {

                    const parsed = new URL(
                        url,
                        document.baseURI
                    );

                    if (
                        parsed.protocol !== "http:" &&
                        parsed.protocol !== "https:"
                    ) {
                        return;
                    }

                    link.href = parsed.href;

                    link.hidden = false;

                } catch (error) {

                    console.warn(
                        "[ProjectCardData] Invalid project link:",
                        url,
                        error
                    );

                }

            }
        );

    }


    /* =====================================================
       CARD METADATA
    ===================================================== */

    function fillMetadata(jsonURL) {

        const frame = window.frameElement;

        const wrapper = frame?.closest(
            ".projectGroup"
        );

        const filename =
            getFilename(jsonURL);

        const number =
            wrapper?.dataset.cardNumber || "";

        const numberElement = card.querySelector(
            "[data-project-card-number]"
        );

        const filenameElement = card.querySelector(
            "[data-project-json-button]"
        );

        if (numberElement && number) {

            numberElement.textContent =
                `#${number}`;

            numberElement.hidden = false;

        }

        if (filenameElement && filename) {

            filenameElement.textContent =
                filename;

            filenameElement.hidden = false;

        }

    }


    /* =====================================================
       HIDE EMPTY INFORMATION SECTIONS
    ===================================================== */

    function updateSections() {

        card.querySelectorAll(
            "[data-project-section]"
        ).forEach(section => {

            const fields = Array.from(
                section.querySelectorAll(
                    "[data-project-field]"
                )
            );

            const hasContent = fields.some(element => {

                if (element.hidden) {
                    return false;
                }

                if (
                    element.tagName === "A" &&
                    !element.getAttribute("href")
                ) {
                    return false;
                }

                if (
                    element.textContent.trim().length > 0
                ) {
                    return true;
                }

                // A link can be valid even when its label
                // is supplied by an icon or child element.

                if (
                    element.tagName === "A" &&
                    element.getAttribute("href")
                ) {
                    return true;
                }

                return false;

            });

            section.hidden = !hasContent;

        });

    }


    /* =====================================================
       UNWRAP PROJECT JSON

       Supports:

       {
           "projectTitle": "Example"
       }

       AND:

       {
           "project": {
               "projectTitle": "Example"
           }
       }

       AND:

       {
           "data": {
               "projectTitle": "Example"
           }
       }
    ===================================================== */

    function unwrapProjectData(data) {

        let project = data;

        if (
            project.project &&
            typeof project.project === "object" &&
            !Array.isArray(project.project)
        ) {

            project = project.project;

        } else if (
            project.data &&
            typeof project.data === "object" &&
            !Array.isArray(project.data)
        ) {

            project = project.data;

        }

        if (
            !project ||
            typeof project !== "object" ||
            Array.isArray(project)
        ) {

            throw new Error(
                "Invalid project information structure."
            );

        }

        return project;

    }


    /* =====================================================
       FILL CARD

       Uses ONLY the JSON fetched for this card.
    ===================================================== */

    function fillCard(project, jsonURL) {

        try {

            fillTextFields(project);

            fillTags(project);

            fillPlatforms(project);

            fillLinks(project);

            fillMetadata(jsonURL);

            updateSections();

            loadedProject = project;

            loadedRecord = {

                url: jsonURL,

                filename: getFilename(jsonURL),

                information: project,

                success: true

            };

            card.dataset.projectLoaded = "true";

            card.dataset.projectJsonURL = jsonURL;

            card.projectInformation = project;

            console.log(
                "[ProjectCardData] CARD INFORMATION LOADED:",
                {
                    jsonURL,
                    project
                }
            );

            card.dispatchEvent(
                new CustomEvent(
                    "projectCardDataLoaded",
                    {
                        bubbles: true,

                        detail: {

                            record: loadedRecord,

                            project,

                            jsonURL

                        }
                    }
                )
            );

            return true;

        } catch (error) {

            console.error(
                "[ProjectCardData] Failed to populate card.",
                error
            );

            return false;

        }

    }


    /* =====================================================
       LOAD THIS CARD'S JSON

       The card fetches only the JSON URL assigned
       to its own iframe.

       It cannot accidentally load another project's
       JSON through a shared filename.
    ===================================================== */

    async function loadCardData() {

        if (loaded) {
            return true;
        }

        if (loading) {
            return false;
        }

        loading = true;

        attempts++;

        try {

            const jsonURL = getCardJSONFile();

            if (!jsonURL) {

                throw new Error(
                    "The card has not received its JSON URL."
                );

            }

            const rawJSON = await fetchProjectJSON(
                jsonURL
            );

            const project = unwrapProjectData(
                rawJSON
            );

            const success = fillCard(
                project,
                jsonURL
            );

            if (!success) {

                throw new Error(
                    "Project information could not be inserted into the card."
                );

            }

            loaded = true;

            return true;

        } catch (error) {

            console.warn(
                "[ProjectCardData] JSON loading attempt failed.",
                {
                    attempt: attempts,

                    error: error.message
                }
            );

            return false;

        } finally {

            loading = false;

        }

    }


    /* =====================================================
       RETRY WHILE CARD IS WAITING FOR ITS JSON URL

       Also retries temporary server/network failures.
    ===================================================== */

    function checkForProjectData() {

        if (loaded) {
            return;
        }

        if (attempts >= SETTINGS.MAX_ATTEMPTS) {

            card.dataset.projectLoaded = "false";

            console.error(
                "[ProjectCardData] FAILED TO LOAD PROJECT INFORMATION.",
                {
                    expectedJSON: getCardJSONFile(),

                    attempts,

                    cardNumber:
                        window.frameElement?.dataset.cardNumber,

                    projectFilename:
                        window.frameElement?.dataset.projectFilename
                }
            );

            card.dispatchEvent(
                new CustomEvent(
                    "projectCardDataLoadFailed",
                    {
                        bubbles: true,

                        detail: {

                            jsonURL: getCardJSONFile(),

                            attempts

                        }
                    }
                )
            );

            return;

        }

        loadCardData().then(success => {

            if (success || loaded) {
                return;
            }

            retryTimer = window.setTimeout(
                checkForProjectData,
                SETTINGS.RETRY_DELAY
            );

        });

    }


    /* =====================================================
       PUBLIC API
    ===================================================== */

    window.ProjectCardData = Object.freeze({

        load: loadCardData,

        getProject: () => loadedProject,

        getRecord: () => loadedRecord,

        getJSONURL: getCardJSONFile,

        isLoaded: () => loaded,

        getAttempts: () => attempts

    });


    /* =====================================================
       START
    ===================================================== */

    console.log(
        "[ProjectCardData] Starting direct JSON loader.",
        {
            jsonURL: getCardJSONFile(),

            cache: "DISABLED",

            storage: "DISABLED",

            matching: "EXACT JSON URL",

            cardNumber:
                window.frameElement?.dataset.cardNumber
        }
    );

    checkForProjectData();


})();
