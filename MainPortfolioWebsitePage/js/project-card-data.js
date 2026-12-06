
"use strict";

/* =========================================================
   PROJECT CARD DATA

   PURPOSE:
   01. Read the existing project JSON cache.
   02. Identify the JSON belonging to this iframe.
   03. Match the JSON using the parent card's filename.
   04. Fill the card's existing HTML fields.
   05. Fill tags and platforms.
   06. Fill project links.
   07. Update card metadata.
   08. Hide empty information sections.

   IMPORTANT:
   This script does NOT load project images.
   Project images are handled by:
   project-card-image-loader.js

   DATA SOURCE:
   projectInformationPageCache
========================================================= */

(() => {

    const STORAGE_KEY = "projectInformationPageCache";

    const card = document.querySelector("[data-project-card]");

    if (!card) {
        console.error("[ProjectCardData] Card element not found.");
        return;
    }

    let loaded = false;
    let attempts = 0;

    const MAX_ATTEMPTS = 80;
    const RETRY_DELAY = 250;


    /* =====================================================
       PATH HELPERS
    ===================================================== */

    function normalizePath(value) {

        return String(value || "")
            .replace(/\\/g, "/")
            .split("?")[0]
            .split("#")[0]
            .replace(/\/+/g, "/")
            .replace(/\/$/, "");

    }


    function getFilename(value) {

        const path = normalizePath(value);

        return path.split("/").pop() || "";

    }


    /* =====================================================
       VALUE HELPERS
    ===================================================== */

    function getNestedValue(object, path) {

        return path.split(".").reduce((current, key) => {

            if (
                current === null ||
                current === undefined ||
                typeof current !== "object"
            ) {
                return undefined;
            }

            return current[key];

        }, object);

    }


    function toText(value) {

        if (value === null || value === undefined) {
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

                    return text ? `${key}: ${text}` : "";

                })
                .filter(Boolean)
                .join("\n");

        }

        return "";

    }


    /* =====================================================
       IDENTIFY THIS CARD'S JSON FILE
    ===================================================== */

    function getCardJSONFile() {

        try {

            const frame = window.frameElement;

            if (!frame) {
                return "";
            }

            const wrapper = frame.closest(".projectGroup");

            return (
                frame.dataset.projectPath ||
                frame.dataset.jsonFile ||
                wrapper?.dataset.projectPath ||
                wrapper?.dataset.jsonFile ||
                wrapper?.dataset.filename ||
                ""
            );

        } catch (error) {

            console.error(
                "[ProjectCardData] Could not identify JSON file.",
                error
            );

            return "";

        }

    }


    /* =====================================================
       READ PROJECT INFORMATION CACHE
    ===================================================== */

    function readCache() {

        try {

            if (
                window.parent.ProjectInformationLoader &&
                typeof window.parent.ProjectInformationLoader
                    .getStoredInformation === "function"
            ) {

                const stored =
                    window.parent.ProjectInformationLoader
                        .getStoredInformation();

                if (Array.isArray(stored)) {
                    return { information: stored };
                }

                if (
                    stored &&
                    Array.isArray(stored.information)
                ) {
                    return stored;
                }

            }

        } catch (error) {

            console.warn(
                "[ProjectCardData] Parent loader unavailable.",
                error
            );

        }


        try {

            const storage =
                window.parent.localStorage.getItem(STORAGE_KEY);

            if (!storage) {
                return null;
            }

            const cache = JSON.parse(storage);

            if (Array.isArray(cache)) {
                return { information: cache };
            }

            if (
                cache &&
                Array.isArray(cache.information)
            ) {
                return cache;
            }

            console.error(
                "[ProjectCardData] Invalid project cache.",
                cache
            );

            return null;

        } catch (error) {

            console.error(
                "[ProjectCardData] Could not read project cache.",
                error
            );

            return null;

        }

    }


    /* =====================================================
       MATCH THE JSON RECORD TO THIS CARD
    ===================================================== */

    function findMatchingRecord(cache) {

        if (!cache?.information) {
            return null;
        }

        const cardFile = getCardJSONFile();

        if (!cardFile) {

            console.error(
                "[ProjectCardData] Parent card has no JSON path."
            );

            return null;

        }

        const targetPath = normalizePath(cardFile);
        const targetFilename = getFilename(cardFile);

        console.log(
            "[ProjectCardData] Searching for:",
            cardFile
        );


        // Exact path match.

        let match = cache.information.find(record => {

            return (
                normalizePath(record.url) === targetPath
            );

        });

        if (match) {
            return match;
        }


        // Filename match.

        match = cache.information.find(record => {

            return (
                getFilename(record.url) === targetFilename ||
                getFilename(record.filename) === targetFilename
            );

        });

        return match || null;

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


    function getField(project, fieldName) {

        const aliases =
            FIELD_ALIASES[fieldName] || [fieldName];

        for (const alias of aliases) {

            const value = getNestedValue(project, alias);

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

            const element = document.createElement("span");

            element.className = "project-tag";
            element.textContent = text;

            container.appendChild(element);

        });

        container.hidden = container.children.length === 0;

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

        const platforms = getField(project, "platforms");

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

            const element = document.createElement("span");

            element.className = "platform-item";
            element.textContent = text;

            container.appendChild(element);

        });

        container.hidden = container.children.length === 0;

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

                    value = getNestedValue(project, alias);

                    if (value) {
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

                    const parsed = new URL(url);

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
                        url
                    );

                }

            }
        );

    }


    /* =====================================================
       CARD METADATA
    ===================================================== */

    function fillMetadata(record) {

        const wrapper =
            window.frameElement?.closest(".projectGroup");

        const filename =
            record.filename ||
            getFilename(record.url) ||
            wrapper?.dataset.projectFilename ||
            "";

        const number =
            wrapper?.dataset.cardNumber || "";

        const numberElement = card.querySelector(
            "[data-project-card-number]"
        );

        const filenameElement = card.querySelector(
            "[data-project-json-button]"
        );

        if (numberElement && number) {

            numberElement.textContent = `#${number}`;
            numberElement.hidden = false;

        }

        if (filenameElement && filename) {

            filenameElement.textContent = filename;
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
                section.querySelectorAll("[data-project-field]")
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

                return element.textContent.trim().length > 0;

            });

            section.hidden = !hasContent;

        });

    }


    /* =====================================================
       FILL CARD
    ===================================================== */

    function fillCard(record) {

        if (!record || record.success !== true) {

            console.error(
                "[ProjectCardData] JSON record was unsuccessful.",
                record
            );

            return false;

        }

        let project =
            record.information ??
            record.project ??
            record.data;

        if (
            project &&
            project.project &&
            typeof project.project === "object"
        ) {
            project = project.project;
        }

        if (
            !project ||
            typeof project !== "object" ||
            Array.isArray(project)
        ) {

            console.error(
                "[ProjectCardData] Invalid project information.",
                record
            );

            return false;

        }


        // Information only. No image loading here.

        fillTextFields(project);
        fillTags(project);
        fillPlatforms(project);
        fillLinks(project);
        fillMetadata(record);
        updateSections();

        card.dataset.projectLoaded = "true";

        card.projectInformation = project;

        console.log(
            "[ProjectCardData] CARD INFORMATION LOADED:",
            record.filename || record.url,
            project
        );

        card.dispatchEvent(
            new CustomEvent("projectCardDataLoaded", {
                bubbles: true,
                detail: {
                    record,
                    project
                }
            })
        );

        return true;

    }


    /* =====================================================
       LOAD THIS CARD
    ===================================================== */

    function loadCardData() {

        if (loaded) {
            return true;
        }

        attempts++;

        const cache = readCache();

        if (!cache) {
            return false;
        }

        const record = findMatchingRecord(cache);

        if (!record) {
            return false;
        }

        if (fillCard(record)) {

            loaded = true;

            return true;

        }

        return false;

    }


    /* =====================================================
       RETRY WHILE CACHE IS LOADING
    ===================================================== */

    function checkForProjectData() {

        if (loaded) {
            return;
        }

        if (loadCardData()) {
            return;
        }

        if (attempts >= MAX_ATTEMPTS) {

            console.error(
                "[ProjectCardData] FAILED TO LOAD CARD INFORMATION.",
                {
                    expectedJSON: getCardJSONFile(),
                    storageKey: STORAGE_KEY,
                    cache: readCache()
                }
            );

            return;

        }

        window.setTimeout(
            checkForProjectData,
            RETRY_DELAY
        );

    }


    /* =====================================================
       PUBLIC API
    ===================================================== */

    window.ProjectCardData = {

        load: loadCardData,

        getProject: () => card.projectInformation || null,

        isLoaded: () => loaded

    };


    /* =====================================================
       START
    ===================================================== */

    console.log(
        "[ProjectCardData] Starting information loader.",
        {
            jsonFile: getCardJSONFile(),
            storageKey: STORAGE_KEY
        }
    );

    checkForProjectData();

})();
