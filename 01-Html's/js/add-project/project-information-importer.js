
"use strict";

/* =====================================================
   PROJECT INFORMATION IMPORTER

   RESPONSIBILITIES:
   01. Read and validate JSON.
   02. Import project information into HTML fields.
   03. Update ProjectState without deleting existing data.
   04. Match JSON keys to HTML IDs and names.
   05. Import text, number, checkbox, radio and select fields.
   06. Report missing and failed fields.
   07. Preserve ORIGINAL COMPLETE JSON for Import Manager.
   08. Immediately refresh ProjectInformationCollector.
   09. Keep live collection running after importing.
   10. Never let imported JSON override newer textbox edits.

   DOES NOT IMPORT:
   - Images
   - Videos
   - Downloads
   - Media files

   CONTROLLED BY:
   ProjectImport (Import Manager)
===================================================== */

window.ProjectInformationImporter = (() => {

    let initialized = false;
    let lastProjectData = null;

    /* =====================================================
       01. EXCLUDED MEDIA KEYS
    ===================================================== */

    const EXCLUDED_KEYS = new Set([
        "projectImages",
        "projectVideos",
        "projectDownloads",
        "coverImage",
        "cover",
        "screenshots",
        "gameplayImages",
        "environmentImages",
        "characterImages",
        "uiImages",
        "technicalImages",
        "others",
        "gameplayVideos",
        "developmentVideos",
        "technicalDemonstrations",
        "trailers"
    ]);

    const SOCIAL_LINK_PREFIXES = [
        "github",
        "linkedin",
        "steam",
        "facebook",
        "youtube",
        "discord",
        "instagram",
        "twitter",
        "twitch",
        "reddit",
        "itchio",
        "artstation",
        "behance"
    ];

    const SOCIAL_LINK_KEYS = new Set([
        "externalLinks",
        "customLinkTitle[]",
        "customLinkURLTitle[]",
        "customLinkURL[]",
        "customLinkSecondTitle[]",
        "customLinkSecondURLTitle[]",
        "customLinkSecondURL[]",
        "githubLink",
        "storeLink",
        "steamLink",
        "facebookLink",
        "youtubeLink",
        "discordLink",
        "instagramLink",
        "twitterLink",
        "twitchLink",
        "redditLink",
        "itchioLink",
        "artstationLink",
        "behanceLink",
        "linkedinLink"
    ]);

    /* =====================================================
       02. DEBUG
    ===================================================== */

    function debug(type, message, details = null) {

        const controller = window.DebugController;

        if (
            controller &&
            typeof controller[type] === "function"
        ) {

            controller[type](
                "INFORMATION IMPORTER",
                message,
                details
            );

        } else {

            console.log(
                "[INFORMATION IMPORTER]",
                message,
                details || ""
            );

        }

    }

    /* =====================================================
       03. JSON VALIDATION
    ===================================================== */

    function validateJSON(data) {

        if (
            !data ||
            typeof data !== "object" ||
            Array.isArray(data)
        ) {

            throw new Error(
                "INVALID JSON STRUCTURE.\n\n" +
                "The JSON root must be an object."
            );

        }

        const title = data.projectTitle || data.title;

        if (
            typeof title !== "string" ||
            !title.trim()
        ) {

            throw new Error(
                "PROJECT TITLE IS MISSING.\n\n" +
                "Required: projectTitle or title."
            );

        }

        if (
            data.projectId !== undefined &&
            typeof data.projectId !== "string"
        ) {

            throw new Error("PROJECT ID IS INVALID.");

        }

        ["projectImages", "projectVideos"].forEach(key => {

            if (
                data[key] !== undefined &&
                (
                    !data[key] ||
                    typeof data[key] !== "object" ||
                    Array.isArray(data[key])
                )
            ) {

                throw new Error(
                    key + " MUST BE AN OBJECT."
                );

            }

        });

        return {

            valid: true,

            title,

            projectId: data.projectId || "NOT PROVIDED"

        };

    }

    /* =====================================================
       04. FIELD MATCHING
    ===================================================== */

    function isExcluded(key) {

        return EXCLUDED_KEYS.has(key);

    }

    function findFields(key) {

        const fields = [];

        const byId = document.getElementById(key);

        if (byId) {
            fields.push(byId);
        }

        document.querySelectorAll("[name]").forEach(field => {

            if (
                field.name === key &&
                !fields.includes(field)
            ) {

                fields.push(field);

            }

        });

        return fields;

    }

    /* =====================================================
       05. FIELD VALUE IMPORT
    ===================================================== */

    function setFieldValue(field, value) {

        if (
            !field ||
            value === undefined ||
            ["file", "button", "submit", "reset"].includes(field.type)
        ) {

            return false;

        }

        if (field.type === "checkbox") {

            field.checked =
                value === true ||
                value === 1 ||
                value === "true" ||
                value === "yes";

        } else if (field.type === "radio") {

            field.checked =
                field.value === String(value);

            return field.checked;

        } else if (
            field.tagName === "SELECT" &&
            field.multiple
        ) {

            const values = (
                Array.isArray(value)
                    ? value
                    : [value]
            ).map(String);

            Array.from(field.options).forEach(option => {

                option.selected = values.includes(option.value);

            });

        } else {

            if (
                value !== null &&
                typeof value === "object"
            ) {

                return false;

            }

            field.value = value === null ? "" : String(value);

        }

        return true;

    }

    function setFieldsValue(fields, value) {
        if (!Array.isArray(value)) {
            let imported = false;

            fields.forEach(field => {
                if (setFieldValue(field, value)) {
                    imported = true;
                }
            });

            return imported;
        }

        if (
            fields.length === 1 &&
            fields[0].tagName === "SELECT" &&
            fields[0].multiple
        ) {
            return setFieldValue(fields[0], value);
        }

        if (
            fields.every(field =>
                field.type === "checkbox" ||
                field.type === "radio"
            )
        ) {
            const selectedValues = new Set(value.map(String));

            fields.forEach(field => {
                field.checked = selectedValues.has(field.value);
            });

            return true;
        }

        let imported = false;

        fields.forEach((field, index) => {
            if (setFieldValue(field, value[index] ?? "")) {
                imported = true;
            }
        });

        return imported;
    }

    /* =====================================================
       06. NOTIFY LIVE COLLECTOR

       IMPORTANT:
       All fields are imported first.
       Then the collector is refreshed.

       This prevents the importer from becoming
       the permanent source of current information.
    ===================================================== */

    function notifyLiveCollector() {

        // Update the actual collector immediately.
        const collector = window.ProjectInformationCollector;

        if (
            collector &&
            typeof collector.refresh === "function"
        ) {

            collector.refresh();

        }

        // Notify other project systems.
        window.dispatchEvent(
            new CustomEvent("projectInformationImported", {
                detail: {
                    importedAt: new Date().toISOString()
                }
            })
        );

        debug(
            "success",
            "LIVE PROJECT INFORMATION COLLECTOR REFRESHED."
        );

    }

    /* =====================================================
       07. PROJECT STATE

       MERGE imported information.
       DO NOT DELETE unrelated existing state.
    ===================================================== */

    function updateProjectState(data) {

        const state = window.ProjectState;

        if (!state || typeof state !== "object") {

            return {

                updated: false,

                message: "ProjectState does not exist."

            };

        }

        const informationData = {};

        Object.entries(data).forEach(([key, value]) => {

            if (!isExcluded(key)) {

                informationData[key] = value;

            }

        });

        if (typeof state.setProjectData === "function") {

            const existing =
                state.projectData &&
                typeof state.projectData === "object"
                    ? state.projectData
                    : {};

            state.setProjectData({
                ...existing,
                ...informationData
            });

        } else {

            state.projectData = {

                ...(state.projectData || {}),

                ...informationData

            };

            state.projectId =
                data.projectId ||
                state.projectId ||
                "";

            state.createdAt =
                data.createdAt ||
                state.createdAt ||
                "";

            state.updatedAt =
                data.updatedAt ||
                state.updatedAt ||
                "";

            state.lastSaved =
                data.lastSaved ||
                state.lastSaved ||
                "";

        }

        return {

            updated: true,

            data: informationData

        };

    }

    /* =====================================================
       08. INFORMATION IMPORT

       DOES NOT REPLACE THE LIVE COLLECTOR.

       IMPORTED VALUES ARE PLACED INTO HTML FIELDS.
       SUBSEQUENT USER EDITS ARE COLLECTED NORMALLY.
    ===================================================== */

    function importInformation(data) {

        let imported = 0;

        const missing = [];

        const excluded = [];

        const failed = [];

        const importedFields = [];

        const formFields =
            data.formFields &&
            typeof data.formFields === "object" &&
            !Array.isArray(data.formFields)
                ? data.formFields
                : {};

        const fieldsToImport = {
            ...formFields,
            ...data
        };

        delete fieldsToImport.formFields;

        Object.entries(fieldsToImport).forEach(([key, value]) => {

            if (
                SOCIAL_LINK_KEYS.has(key) ||
                SOCIAL_LINK_PREFIXES.some(prefix =>
                    key === prefix + "Title[]" ||
                    key === prefix + "URL[]"
                )
            ) {
                excluded.push(key);
                return;
            }

            if (isExcluded(key)) {

                excluded.push(key);

                return;

            }

            if (
                value !== null &&
                typeof value === "object" &&
                !Array.isArray(value)
            ) {

                failed.push(
                    key + " (nested information needs a matching importer)"
                );

                return;

            }

            const fields = findFields(key);

            if (!fields.length) {

                missing.push(key);

                return;

            }

            const fieldImported = setFieldsValue(fields, value);

            if (fieldImported) {

                imported++;

                importedFields.push(key);

            } else {

                failed.push(key);

            }

        });

        // Update project state without replacing unrelated data.
        const stateResult = updateProjectState(data);

        // Resize textareas if the handler exists.
        if (
            window.ProjectTextareaHandler &&
            typeof window.ProjectTextareaHandler.resizeAllTextareas === "function"
        ) {

            window.ProjectTextareaHandler.resizeAllTextareas();

        }

        if (
            window.ProjectSocialMediaLinksLoader &&
            typeof window.ProjectSocialMediaLinksLoader.load === "function"
        ) {
            window.ProjectSocialMediaLinksLoader.load(data);

            if (!document.querySelector("#socialMediaLinksSection")) {
                let attempts = 0;

                const retry = window.setInterval(() => {
                    attempts++;

                    if (
                        window.ProjectSocialMediaLinksLoader.load(data) ||
                        attempts >= 40
                    ) {
                        window.clearInterval(retry);
                    }
                }, 50);
            }
        }

        // Refresh AFTER all fields have been populated.
        notifyLiveCollector();

        return {

            imported,

            missing,

            excluded,

            failed,

            importedFields,

            stateUpdated: stateResult.updated

        };

    }

    /* =====================================================
       09. IMPORT JSON FILE
    ===================================================== */

    function importProjectData(data) {

        const validation = validateJSON(data);

        debug(
            "success",
            "JSON VALIDATION PASSED.",
            validation
        );

        lastProjectData = data;

        const result = importInformation(data);

        debug(
            "success",
            "INFORMATION IMPORT COMPLETED. LIVE COLLECTION ENABLED.",
            {
                result,
                projectData: data,
                liveInformation: window.ProjectCollectedInformation
            }
        );

        return {
            success: true,
            valid: true,
            validation,
            result,
            projectData: data,
            collectedInformation:
                window.ProjectCollectedInformation || null
        };
    }

    function importFile(file) {

        return new Promise((resolve, reject) => {

            if (!file) {

                const error = new Error(
                    "NO JSON FILE WAS SELECTED."
                );

                reject(error);

                return;

            }

            if (
                !file.name ||
                !file.name.toLowerCase().endsWith(".json")
            ) {

                const error = new Error(
                    "INVALID FILE TYPE.\n\n" +
                    "Please select a .json file."
                );

                reject(error);

                return;

            }

            const reader = new FileReader();

            reader.onload = () => {

                try {

                    let data;

                    try {

                        data = JSON.parse(reader.result);

                    } catch (error) {

                        throw new Error(
                            "JSON IS INVALID.\n\n" +
                            error.message
                        );

                    }

                    resolve(importProjectData(data));

                } catch (error) {

                    lastProjectData = null;

                    debug(
                        "error",
                        "INFORMATION IMPORT FAILED.",
                        error
                    );

                    reject(error);

                }

            };

            reader.onerror = () => {

                const error = new Error(
                    "THE JSON FILE COULD NOT BE READ."
                );

                reject(error);

            };

            reader.readAsText(file);

        });

    }

    /* =====================================================
       10. GET CURRENT LIVE INFORMATION

       Always reads the collector's latest collection.
    ===================================================== */

    function getLiveInformation() {

        const collector = window.ProjectInformationCollector;

        if (
            collector &&
            typeof collector.refresh === "function"
        ) {

            return collector.refresh();

        }

        return window.ProjectCollectedInformation || null;

    }

    /* =====================================================
       11. INITIALIZE
    ===================================================== */

    function initialize() {

        if (initialized) return;

        initialized = true;

        debug(
            "success",
            "INFORMATION IMPORTER INITIALIZED."
        );

    }

    /* =====================================================
       12. PUBLIC API
    ===================================================== */

    return Object.freeze({

        initialize,

        validateJSON,

        importFile,

        importProjectData,

        importInformation,

        getProjectData() {

            // Original imported JSON.
            return lastProjectData;

        },

        getLiveInformation,

        getImportedProjectData() {

            return lastProjectData;

        }

    });

})();

window.ProjectInformationImporter.initialize();
