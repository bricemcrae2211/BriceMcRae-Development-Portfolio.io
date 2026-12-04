
"use strict";

/* =========================================================
   GAME PROJECT JSON FOLDER INFORMATION LOADER

   RESPONSIBILITIES:
   01. Find selected project information.
   02. Find the project JSON file path.
   03. Resolve the folder containing that JSON file.
   04. Add the folder path to project card information.
   05. Publish folder information for other loaders.

   DOES NOT:
   - Fetch JSON files.
   - Read JSON contents.
   - Load images.
   - Create image slots.
   - Create HTML cards.
========================================================= */

(function () {

    const SETTINGS = {
        STORAGE_KEY: "selectedProjectInformation",
        DEBUG: true
    };

    function log(...args) {
        if (SETTINGS.DEBUG) {
            console.log("[Project JSON Folder Loader]", ...args);
        }
    }

    function reportError(...args) {
        console.error("[Project JSON Folder Loader]", ...args);
    }

    /* =====================================================
       GET SELECTED PROJECT INFORMATION
    ===================================================== */

    function getSelectedProjectInformation() {

        if (
            window.ProjectInformationLoader &&
            typeof window.ProjectInformationLoader.get === "function"
        ) {
            const information =
                window.ProjectInformationLoader.get();

            if (information) {
                return information;
            }
        }

        const globalInformation =
            window.selectedProjectInformation ||
            window.SelectedProjectInformation ||
            window.projectInformation ||
            window.ProjectInformation;

        if (globalInformation) {
            return globalInformation;
        }

        const storedInformation =
            localStorage.getItem(SETTINGS.STORAGE_KEY);

        if (!storedInformation) {
            throw new Error(
                "No selected project information was found."
            );
        }

        try {
            return JSON.parse(storedInformation);
        } catch (error) {
            throw new Error(
                "Selected project information contains invalid JSON: " +
                error.message
            );
        }
    }

    /* =====================================================
       PARSE PROJECT OBJECT
    ===================================================== */

    function parseObject(value) {

        if (typeof value === "string") {
            try {
                value = JSON.parse(value);
            } catch (error) {
                return null;
            }
        }

        if (
            !value ||
            typeof value !== "object" ||
            Array.isArray(value)
        ) {
            return null;
        }

        return value;
    }

    function getProjectObject(information) {

        const candidates = [
            information.projectJSON,
            information.project,
            information.completeSavedRecord?.project,
            information.completeSavedRecord?.projectJSON,
            information
        ];

        for (const candidate of candidates) {

            const project = parseObject(candidate);

            if (project) {
                return project;
            }
        }

        throw new Error(
            "Selected project object is invalid."
        );
    }

    /* =====================================================
       FIND JSON FILE PATH
    ===================================================== */

    function getJSONPath(information, project) {

        const candidates = [

            information.jsonPath,
            information.projectJSONPath,
            information.projectJsonPath,
            information.projectFilePath,
            information.jsonFile,
            information.jsonFilePath,

            information.projectReferences?.jsonPath,
            information.projectReferences?.jsonFile,
            information.projectReferences?.jsonFilePath,

            information.projectJSON?.jsonPath,
            information.projectJSON?.projectJSONPath,
            information.projectJSON?.projectJsonPath,
            information.projectJSON?.projectFilePath,
            information.projectJSON?.jsonFile,
            information.projectJSON?.jsonFilePath,

            information.project?.jsonPath,
            information.project?.projectJSONPath,
            information.project?.projectJsonPath,
            information.project?.projectFilePath,
            information.project?.jsonFile,
            information.project?.jsonFilePath,

            information.completeSavedRecord?.jsonPath,
            information.completeSavedRecord?.jsonFilePath,
            information.completeSavedRecord?.project?.jsonPath,
            information.completeSavedRecord?.project?.jsonFilePath,

            project.jsonPath,
            project.projectJSONPath,
            project.projectJsonPath,
            project.projectFilePath,
            project.jsonFile,
            project.jsonFilePath

        ];

        const jsonPath = candidates.find(function (path) {
            return (
                typeof path === "string" &&
                path.trim().length > 0
            );
        });

        if (!jsonPath) {
            throw new Error(
                "Could not find the project JSON file path."
            );
        }

        return jsonPath.trim();
    }

    /* =====================================================
       RESOLVE JSON FILE URL
    ===================================================== */

    function resolveJSONFile(jsonPath) {

        const normalizedPath =
            jsonPath.replace(/\\/g, "/");

        try {
            return new URL(
                normalizedPath,
                document.baseURI
            );
        } catch (error) {
            throw new Error(
                "Could not resolve project JSON file path: " +
                jsonPath
            );
        }
    }

    /* =====================================================
       RESOLVE JSON CONTAINING FOLDER
    ===================================================== */

    function resolveJSONFolder(jsonURL) {
        return new URL("./", jsonURL);
    }

    /* =====================================================
       ADD FOLDER INFORMATION TO CARD INFORMATION
    ===================================================== */

    function addFolderInformation(
        information,
        project,
        jsonPath,
        jsonURL,
        folderURL
    ) {

        const folderInformation = {

            jsonFilePath: jsonPath,

            jsonFileURL: jsonURL.href,

            jsonFolderURL: folderURL.href,

            jsonFolderPath: folderURL.pathname,

            jsonFolderName:
                folderURL.pathname
                    .split("/")
                    .filter(Boolean)
                    .pop() || ""

        };

        information.projectJSONFolder =
            folderInformation;

        project.projectJSONFolder =
            folderInformation;

        if (
            !information.cardInformation ||
            typeof information.cardInformation !== "object"
        ) {
            information.cardInformation = {};
        }

        information.cardInformation.projectJSONFolder =
            folderInformation;

        information.cardInformation.jsonFolderPath =
            folderURL.href;

        window.GameProjectJSONFolderInformation =
            folderInformation;

        log(
            "JSON FOLDER INFORMATION READY:",
            folderInformation
        );

        return folderInformation;
    }

    /* =====================================================
       LOAD FOLDER INFORMATION
    ===================================================== */

    function load() {

        try {

            const information =
                getSelectedProjectInformation();

            if (
                !information ||
                typeof information !== "object"
            ) {
                throw new Error(
                    "Selected project information is invalid."
                );
            }

            const project =
                getProjectObject(information);

            const jsonPath =
                getJSONPath(information, project);

            const jsonURL =
                resolveJSONFile(jsonPath);

            const folderURL =
                resolveJSONFolder(jsonURL);

            const folderInformation =
                addFolderInformation(
                    information,
                    project,
                    jsonPath,
                    jsonURL,
                    folderURL
                );

            const result = {

                success: true,

                information: information,

                project: project,

                jsonFilePath: jsonPath,

                jsonFileURL: jsonURL.href,

                projectFolderURL: folderURL.href,

                projectFolderPath: folderURL.pathname,

                folderInformation: folderInformation

            };

            document.dispatchEvent(
                new CustomEvent(
                    "projectJSONFolderInformationReady",
                    {
                        detail: result
                    }
                )
            );

            log("PROJECT JSON FOLDER READY:", folderURL.href);

            return result;

        } catch (error) {

            reportError(
                "FOLDER INFORMATION FAILED:",
                error.message
            );

            return {
                success: false,
                error: error.message,
                information: null,
                project: null,
                jsonFilePath: null,
                jsonFileURL: null,
                projectFolderURL: null,
                projectFolderPath: null,
                folderInformation: null
            };
        }
    }

    /* =====================================================
       PUBLIC API
    ===================================================== */

    window.GameProjectJSONFolderLoader = {

        load: load,

        getInformation: function () {
            return window.GameProjectJSONFolderInformation || null;
        },

        getFolder: function () {
            return window.GameProjectJSONFolderInformation?.jsonFolderURL || null;
        },

        getFolderPath: function () {
            return window.GameProjectJSONFolderInformation?.jsonFolderPath || null;
        },

        getJSONFilePath: function () {
            return window.GameProjectJSONFolderInformation?.jsonFilePath || null;
        }

    };

    /* =====================================================
       START
    ===================================================== */

    function start() {
        log("STARTED.");
        load();
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            start,
            { once: true }
        );
    } else {
        start();
    }

})();
