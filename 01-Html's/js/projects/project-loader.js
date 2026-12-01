
"use strict";

/* =====================================================
   PROJECT LOADER

   CONTROLS:
   01. GitHub connection
   02. Repository tree
   03. JSON discovery
   04. JSON downloads
   05. Concurrent loading
   06. Information Importer connection
   07. JSON validation
   08. Loading results

   JSON VALIDATION IS HANDLED BY PROJECT IMPORT.
===================================================== */

window.ProjectLoader = (() => {


    /* =====================================================
       GITHUB SETTINGS
    ===================================================== */

    const GITHUB_OWNER = "bricemcrae2211";

    const GITHUB_REPOSITORY =
        "BriceMcRae-Development-Portfolio.io";

    const GITHUB_BRANCH = "main";

    const GITHUB_PROJECT_FOLDER = "projects";


    const GITHUB_TREE_API_URL =
        `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPOSITORY}/git/trees/${GITHUB_BRANCH}?recursive=1`;


    const GITHUB_RAW_BASE_URL =
        `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPOSITORY}/${GITHUB_BRANCH}/`;


    /* =====================================================
       LOADING SETTINGS
    ===================================================== */

    const MAX_CONCURRENT_DOWNLOADS = 6;

    let discoveredProjectFiles = [];


    /* =====================================================
       DEBUG
    ===================================================== */

    function debug(type, message, details = null) {

        if (
            window.DebugController &&
            typeof window.DebugController[type] === "function"
        ) {

            window.DebugController[type](
                "PROJECT LOADER",
                message,
                details
            );

        } else {

            console.warn(
                "[PROJECT LOADER]",
                message,
                details
            );

        }

    }


    /* =====================================================
       ALERT
    ===================================================== */

    function showStatus(title, message) {

        alert(title + "\n\n" + message);

    }


    /* =====================================================
       CHECK INFORMATION IMPORTER
    ===================================================== */

    function checkInformationImporter() {

        if (!window.ProjectImport) {

            showStatus(
                "INFORMATION IMPORTER NOT FOUND",
                "ProjectImport does not exist.\n\n" +
                "Required file: information-importer.js"
            );

            return false;

        }


        const requiredFunctions = [
            "validateProjectJSON",
            "validateLoadedProjects"
        ];


        for (const name of requiredFunctions) {

            if (
                typeof window.ProjectImport[name] !== "function"
            ) {

                showStatus(
                    "INFORMATION IMPORTER INVALID",
                    "Missing function: ProjectImport." + name + "()"
                );

                return false;

            }

        }


        debug(
            "success",
            "Information Importer connection verified."
        );

        return true;

    }


    /* =====================================================
       CHECK PROJECT LOADER
    ===================================================== */

    function getFetchErrorMessage(error, filename = "") {

        const prefix = filename ? filename + ": " : "";

        if (!navigator.onLine) {

            return prefix + "Your browser is offline.";

        }

        if (error instanceof TypeError) {

            return prefix +
                "Network request failed. Check connection or GitHub availability.";

        }

        return prefix + (
            error?.message || "Unknown error."
        );

    }


    /* =====================================================
       DISCOVER GITHUB JSON FILES
    ===================================================== */

    async function discoverProjectFiles() {

        debug(
            "info",
            "Checking Information Importer."
        );


        if (!checkInformationImporter()) {

            throw new Error(
                "Information Importer is not connected."
            );

        }


        debug(
            "info",
            "Connecting to GitHub."
        );


        let response;

        try {

            response = await fetch(
                GITHUB_TREE_API_URL,
                {
                    method: "GET",
                    cache: "no-store"
                }
            );

        } catch (error) {

            throw new Error(
                getFetchErrorMessage(error)
            );

        }


        if (!response.ok) {

            if (response.status === 403) {

                throw new Error(
                    "GitHub API access denied or rate limit reached."
                );

            }

            if (response.status === 404) {

                throw new Error(
                    "Repository, branch or GitHub tree not found.\n\n" +
                    "Check repository name and branch."
                );

            }

            throw new Error(
                "GitHub API request failed. HTTP " +
                response.status
            );

        }


        const tree = await response.json();


        if (!Array.isArray(tree.tree)) {

            throw new Error(
                "Invalid GitHub repository tree."
            );

        }


        if (tree.truncated) {

            throw new Error(
                "GitHub truncated the repository tree."
            );

        }


        /* PROJECT FOLDER */

        const projectFolder =
            GITHUB_PROJECT_FOLDER.replace(/^\/+|\/+$/g, "");

        const folderPrefix = projectFolder + "/";


        /* FIND JSON FILES */

        discoveredProjectFiles = tree.tree

            .filter(item =>

                item &&
                item.type === "blob" &&
                typeof item.path === "string" &&
                item.path.startsWith(folderPrefix) &&
                item.path.toLowerCase().endsWith(".json")

            )

            .map(item => {

                const path = item.path;

                const encodedPath = path
                    .split("/")
                    .map(segment => encodeURIComponent(segment))
                    .join("/");

                return {

                    name: path.split("/").pop(),

                    path,

                    url: GITHUB_RAW_BASE_URL + encodedPath

                };

            })

            .sort((a, b) =>
                a.path.localeCompare(b.path)
            );


        debug(
            "success",
            "GitHub project JSON discovery completed.",
            {
                repository:
                    GITHUB_OWNER + "/" + GITHUB_REPOSITORY,

                discovered:
                    discoveredProjectFiles.length
            }
        );


        return discoveredProjectFiles.slice();

    }


    /* =====================================================
       LOAD ONE JSON FILE
    ===================================================== */

    function resolveProjectImageURL(fileURL, imagePath) {

        if (
            typeof imagePath !== "string" ||
            !imagePath.trim()
        ) {
            return "";
        }

        const path = imagePath.trim().replace(/\\/g, "/");

        try {

            const absoluteURL = new URL(path);

            if (
                absoluteURL.protocol === "http:" ||
                absoluteURL.protocol === "https:"
            ) {
                return absoluteURL.href;
            }

        } catch {
            /* Relative project image path. */
        }

        const encodedPath = path
            .replace(/^\/+/, "")
            .split("/")
            .map(segment => encodeURIComponent(segment))
            .join("/");

        return new URL(
            encodedPath,
            new URL("./", fileURL)
        ).href;

    }

    function getFallbackProjectTitle(file) {

        const pathSegments =
            String(file.path || "").split("/");

        const filename =
            String(file.name || pathSegments[pathSegments.length - 1] || "");

        if (
            filename.toLowerCase() === "project.json" &&
            pathSegments.length > 1
        ) {
            return pathSegments[pathSegments.length - 2];
        }

        return filename.replace(/\.json$/i, "") ||
            "Unnamed Project";

    }


    function createProjectRecord(file, data, errorMessage = "") {

        const hasObjectData =
            data !== null &&
            typeof data === "object" &&
            !Array.isArray(data);

        const projectData = hasObjectData
            ? { ...data }
            : { sourceJSON: data };

        const title = [
            projectData.projectTitle,
            projectData.title,
            projectData.name,
            projectData.projectName
        ].find(value =>
            typeof value === "string" &&
            value.trim()
        ) || getFallbackProjectTitle(file);

        projectData.projectTitle = title;

        if (
            typeof projectData.projectId !== "string" ||
            !projectData.projectId.trim()
        ) {
            projectData.projectId = "file:" + file.path;
        }

        if (errorMessage) {
            projectData.projectLoadError = errorMessage;

            if (
                typeof projectData.shortDescription !== "string" ||
                !projectData.shortDescription.trim()
            ) {
                projectData.shortDescription =
                    "This JSON file could not be fully validated. " +
                    "See projectLoadError for details.";
            }
        }

        const coverImagePath =
            projectData.projectImages?.cover ||
            projectData.coverImage ||
            projectData.imageURL ||
            projectData.image;

        const coverImageURL =
            resolveProjectImageURL(
                file.url,
                coverImagePath
            );

        if (coverImageURL) {
            projectData.image = coverImageURL;
        }

        return {
            name: file.name,
            path: file.path,
            url: file.url,
            data: projectData,
            valid: !errorMessage,
            error: errorMessage || ""
        };

    }


    function createLoadFailure(file, error) {

        const errorMessage =
            error?.message ||
            String(error || "Project JSON could not be loaded.");

        return createProjectRecord(
            file,
            null,
            errorMessage
        );

    }


    async function loadProjectJSON(file) {

        if (!file || !file.url || !file.path) {

            throw new Error(
                "Invalid project file information."
            );

        }


        let response;

        try {

            response = await fetch(
                file.url,
                {
                    method: "GET",
                    cache: "no-store"
                }
            );

        } catch (error) {

            return createLoadFailure(
                file,
                getFetchErrorMessage(error, file.name)
            );

        }


        if (!response.ok) {

            return createLoadFailure(
                file,
                "Download failed. HTTP " + response.status
            );

        }


        const jsonText = await response.text();


        if (!jsonText.trim()) {

            return createProjectRecord(
                file,
                { sourceJSONText: jsonText },
                "The JSON file is empty."
            );

        }


        let data;

        try {

            data = JSON.parse(jsonText);

        } catch (error) {

            return createProjectRecord(
                file,
                { sourceJSONText: jsonText },
                "Invalid JSON syntax: " + error.message
            );

        }


        /* VALIDATE THROUGH INFORMATION IMPORTER */

        let validationError = "";

        try {

            ProjectImport.validateProjectJSON(data);

        } catch (error) {

            validationError =
                error?.message ||
                String(error);

        }

        const project = createProjectRecord(
            file,
            data,
            validationError
        );

        if (validationError) {
            debug(
                "error",
                "PROJECT JSON VALIDATION FAILED: " + file.name,
                validationError
            );
        } else {
            debug(
                "success",
                "JSON VALIDATED: " + file.name
            );
        }

        return project;

    }


    /* =====================================================
       LOAD FILES WITH LIMITED CONCURRENCY
    ===================================================== */

    async function loadFilesWithConcurrency(
        files,
        onProgress = null
    ) {

        if (!Array.isArray(files)) {

            throw new Error(
                "Project files must be an array."
            );

        }


        const results = new Array(files.length);

        let nextIndex = 0;

        let completed = 0;


        const workerCount = Math.min(
            MAX_CONCURRENT_DOWNLOADS,
            files.length
        );


        async function worker() {

            while (true) {

                const index = nextIndex++;

                if (index >= files.length) return;


                try {

                    results[index] = {

                        status: "fulfilled",

                        value: await loadProjectJSON(
                            files[index]
                        )

                    };

                } catch (error) {

                    results[index] = {

                        status: "rejected",

                        reason: error

                    };

                    debug(
                        "error",
                        "PROJECT FILE FAILED: " +
                        files[index].name,
                        error
                    );

                }


                completed++;


                if (typeof onProgress === "function") {

                    try {

                        onProgress(
                            completed,
                            files.length,
                            files[index]
                        );

                    } catch (error) {

                        console.error(
                            "Progress callback failed:",
                            error
                        );

                    }

                }

            }

        }


        await Promise.all(

            Array.from(
                { length: workerCount },
                () => worker()
            )

        );


        return results;

    }


    /* =====================================================
       LOAD AND VALIDATE ALL PROJECTS
    ===================================================== */

    async function loadProjects(onProgress = null) {

        if (!checkInformationImporter()) {

            return false;

        }


        const files =
            await discoverProjectFiles();


        debug(
            "info",
            "Downloading " + files.length + " project JSON files."
        );


        const results =
            await loadFilesWithConcurrency(
                files,
                onProgress
            );


        const successful = [];

        const failed = [];


        results.forEach((result, index) => {

            if (
                result.status === "fulfilled" &&
                result.value.valid !== false
            ) {

                successful.push(result.value);

            } else {

                failed.push({

                    name: files[index].name,

                    error:
                        result.status === "fulfilled"
                            ? result.value.error
                            : result.reason.message

                });

            }

        });


        /* FINAL VALIDATION THROUGH IMPORTER */

        const validation =
            ProjectImport.validateLoadedProjects(successful);


        showStatus(
            "PROJECT LOADING COMPLETED",
            "Information Importer: CONNECTED\n" +
            "Project Loader: CONNECTED\n\n" +
            "Discovered: " + files.length + "\n" +
            "Downloaded: " + successful.length + "\n" +
            "Valid JSON: " + validation.valid + "\n" +
            "Invalid JSON: " + validation.invalid + "\n" +
            "Download failures: " + failed.length
        );


        return {

            files,

            loaded: successful,

            failed,

            validation

        };

    }


    /* =====================================================
       INITIALIZE
    ===================================================== */

    function initialize() {

        debug(
            "success",
            "Project Loader initialized."
        );


        if (checkInformationImporter()) {

            debug(
                "success",
                "Information Importer is connected."
            );

        }

    }


    /* =====================================================
       DOCUMENT READY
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


    /* =====================================================
       PUBLIC API
    ===================================================== */

    return Object.freeze({

        discoverProjectFiles,

        loadProjectJSON,

        createLoadFailure,

        loadFilesWithConcurrency,

        loadProjects,

        checkInformationImporter,

        getDiscoveredProjectFiles() {

            return discoveredProjectFiles.slice();

        },

        getSettings() {

            return {

                maxConcurrentDownloads:
                    MAX_CONCURRENT_DOWNLOADS

            };

        }

    });

})();
