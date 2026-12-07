
"use strict";

/* =========================================================
   PROJECT JSON FILE LOCATOR

   INDEX-BASED PROJECT DISCOVERY SYSTEM

   RESPONSIBILITIES:
   01. Automatically start discovery when this script loads.
   02. Locate projects/ relative to this script.
   03. Read the manually maintained project-index.json.
   04. Discover projects using the index.
   05. Locate JSON files using indexed paths.
   06. Support project-root JSON files.
   07. Support immediate project subfolder JSON files.
   08. Verify every JSON file.
   09. Count verified JSON files.
   10. Maintain the complete discovery report.
   11. Provide read-only results to other scripts.

   DISCOVERY METHOD:
   - Reads project-index.json.
   - Does not enumerate repository directories.
   - Does not use the GitHub API.
   - Does not generate an index.
   - Does not modify any project files.

   COMPATIBILITY:
   - Local Live Server.
   - GitHub Pages.
   - Standard HTTP/HTTPS hosting.

   INDEX LOCATION:
   projects/project-index.json

   INDEX FORMAT:
   {
       "projects": [
           {
               "name": "ProjectName",
               "folder": "ProjectFolder/",
               "jsonFiles": [
                   "project.json",
                   "Information/project-information.json"
               ]
           }
       ]
   }

   PRIVATE:
   - Discovery starts automatically once.
   - No public start function.
   - No public restart function.
   - No public stop function.
========================================================= */

window.ProjectLoader = (() => {

    /* =====================================================
       SETTINGS
    ===================================================== */

    const SETTINGS = Object.freeze({

        FOLDERS_BACK: 3,

        PROJECT_FOLDER: "projects",

        INDEX_FILENAME: "project-index.json",

        CACHE: "no-store",

        MAX_SUBFOLDER_DEPTH: 1

    });

    /* =====================================================
       PRIVATE STATE
    ===================================================== */

    let projectFolderURL = null;

    let indexFileURL = null;

    let discoveredFolders = [];

    let discoveredProjectFiles = [];

    let reportLines = [];

    let isScanning = false;

    let scanStarted = false;

    let scanCompleted = false;

    let scanError = null;

    let discoveryPromise = null;

    /* =====================================================
       REPORT LOGGER
    ===================================================== */

    function log(message = "") {

        reportLines.push(String(message));

    }

    /* =====================================================
       LOCATE THIS SCRIPT
    ===================================================== */

    function getScriptURL() {

        const scripts = Array.from(document.scripts);

        const script = scripts.find(item => {

            if (!item.src) return false;

            try {

                const url = new URL(
                    item.src,
                    document.baseURI
                );

                return url.pathname.endsWith(
                    "/project-loader.js"
                );

            } catch {

                return false;

            }

        });

        if (!script) {

            throw new Error(
                "Could not locate project-loader.js."
            );

        }

        return new URL(
            script.src,
            document.baseURI
        );

    }

    /* =====================================================
       LOCATE PROJECT DIRECTORY

       Navigate backwards three folders from this script,
       then enter projects/.
    ===================================================== */

    function locateProjectFolder() {

        const scriptURL = getScriptURL();

        const parentURL = new URL(
            "../".repeat(SETTINGS.FOLDERS_BACK),
            scriptURL
        );

        projectFolderURL = new URL(
            SETTINGS.PROJECT_FOLDER + "/",
            parentURL
        );

        indexFileURL = new URL(
            SETTINGS.INDEX_FILENAME,
            projectFolderURL
        );

        return projectFolderURL.href;

    }

    /* =====================================================
       VALIDATE RELATIVE INDEX PATHS

       Prevent:
       - Absolute paths.
       - External URLs.
       - Parent directory traversal.
       - Invalid project paths.
    ===================================================== */

    function validateRelativePath(path, label) {

        if (
            typeof path !== "string" ||
            !path.trim()
        ) {

            throw new Error(
                "Invalid " + label + ": Path is missing."
            );

        }

        const normalized = path.replace(/\\/g, "/");

        if (
            normalized.startsWith("/") ||
            /^[a-z][a-z0-9+.-]*:/i.test(normalized) ||
            normalized.includes("?") ||
            normalized.includes("#")
        ) {

            throw new Error(
                "Invalid " + label + ": " + path
            );

        }

        const segments = normalized
            .split("/")
            .filter(Boolean);

        if (
            segments.length === 0 ||
            segments.some(segment =>
                segment === "." ||
                segment === ".."
            )
        ) {

            throw new Error(
                "Unsafe " + label + ": " + path
            );

        }

        return segments;

    }

    /* =====================================================
       RESOLVE INDEX PATH

       Converts a relative index path into a URL.

       Encodes individual path segments without
       changing directory separators.
    ===================================================== */

    function resolveIndexPath(baseURL, path, label) {

        const segments = validateRelativePath(
            path,
            label
        );

        const encodedPath = segments
            .map(segment => encodeURIComponent(segment))
            .join("/");

        return new URL(
            encodedPath,
            baseURL
        );

    }

    /* =====================================================
       FETCH MANUAL PROJECT INDEX

       This is the ONLY directory discovery source.

       No GitHub API.
       No directory listing.
       No automatic index generation.
    ===================================================== */

    async function fetchProjectIndex() {

        log("");
        log("========================================");

        log("READING PROJECT INDEX");

        log("========================================");

        log("INDEX URL: " + indexFileURL.href);

        const response = await fetch(indexFileURL.href, {

            method: "GET",

            cache: SETTINGS.CACHE

        });

        log(
            "INDEX HTTP STATUS: " +
            response.status
        );

        if (!response.ok) {

            throw new Error(
                "Project index request failed. HTTP " +
                response.status +
                " | " + indexFileURL.href
            );

        }

        const contentType =
            response.headers.get("content-type") || "";

        log("INDEX CONTENT TYPE: " + contentType);

        if (
            contentType.includes("text/html") ||
            contentType.includes("application/xhtml+xml")
        ) {

            throw new Error(
                "Project index request returned HTML instead of JSON."
            );

        }

        const index = await response.json();

        if (
            !index ||
            typeof index !== "object" ||
            Array.isArray(index) ||
            !Array.isArray(index.projects)
        ) {

            throw new Error(
                "Invalid project-index.json. " +
                "Expected an object containing a projects array."
            );

        }

        log("PROJECT INDEX READ SUCCESSFULLY.");

        log(
            "INDEXED PROJECTS FOUND: " +
            index.projects.length
        );

        return index.projects;

    }

    /* =====================================================
       VALIDATE PROJECT INDEX ENTRY
    ===================================================== */

    function validateProjectEntry(entry, index) {

        if (
            !entry ||
            typeof entry !== "object" ||
            Array.isArray(entry)
        ) {

            throw new Error(
                "Invalid project entry at index " + index
            );

        }

        if (
            typeof entry.name !== "string" ||
            !entry.name.trim()
        ) {

            throw new Error(
                "Project name is missing at index " + index
            );

        }

        if (
            typeof entry.folder !== "string"
        ) {

            throw new Error(
                "Project folder is missing for " + entry.name
            );

        }

        if (!Array.isArray(entry.jsonFiles)) {

            throw new Error(
                "jsonFiles must be an array for " + entry.name
            );

        }

        const folderSegments = validateRelativePath(
            entry.folder,
            "project folder"
        );

        const folderPath = folderSegments.join("/") + "/";

        const jsonFiles = [];

        const seenFiles = new Set();

        for (const filePath of entry.jsonFiles) {

            const fileSegments = validateRelativePath(
                filePath,
                "JSON file"
            );

            const normalizedFile = fileSegments.join("/");

            if (!/\.json$/i.test(normalizedFile)) {

                throw new Error(
                    "Indexed file is not JSON: " +
                    normalizedFile
                );

            }

            const subfolderDepth =
                fileSegments.length - 1;

            if (
                subfolderDepth >
                SETTINGS.MAX_SUBFOLDER_DEPTH
            ) {

                throw new Error(
                    "JSON file exceeds the allowed folder depth: " +
                    normalizedFile
                );

            }

            if (seenFiles.has(normalizedFile)) {

                log(
                    "DUPLICATE INDEX ENTRY IGNORED: " +
                    normalizedFile
                );

                continue;

            }

            seenFiles.add(normalizedFile);

            jsonFiles.push({

                relativePath: normalizedFile,

                filename: fileSegments[
                    fileSegments.length - 1
                ],

                subfolder: subfolderDepth > 0
                    ? fileSegments[0]
                    : null

            });

        }

        return {

            name: entry.name.trim(),

            folder: folderPath,

            jsonFiles

        };

    }

    /* =====================================================
       CREATE PROJECT RECORDS
    ===================================================== */

    function createProjectRecords(indexEntries) {

        discoveredFolders = [];

        const seenProjects = new Set();

        for (let i = 0; i < indexEntries.length; i++) {

            const entry = validateProjectEntry(
                indexEntries[i],
                i
            );

            if (seenProjects.has(entry.folder)) {

                throw new Error(
                    "Duplicate project folder in index: " +
                    entry.folder
                );

            }

            seenProjects.add(entry.folder);

            const projectURL = resolveIndexPath(
                projectFolderURL,
                entry.folder,
                "project folder"
            );

            projectURL.pathname +=
                projectURL.pathname.endsWith("/")
                    ? ""
                    : "/";

            const nestedFolders = new Map();

            for (const file of entry.jsonFiles) {

                if (file.subfolder) {

                    const subfolderURL = resolveIndexPath(
                        projectURL,
                        file.subfolder + "/",
                        "project subfolder"
                    );

                    nestedFolders.set(
                        file.subfolder,
                        {

                            name: file.subfolder,

                            url: subfolderURL.href

                        }
                    );

                }

            }

            discoveredFolders.push({

                name: entry.name,

                url: projectURL.href,

                status: "SCANNING",

                jsonCount: 0,

                jsonCandidates: entry.jsonFiles.length,

                jsonFiles: [],

                directoriesChecked: 0,

                successfulDirectories: 0,

                failedDirectories: [],

                failedFiles: [],

                nestedFolders: Array.from(
                    nestedFolders.values()
                )

            });

            log("");
            log("PROJECT FOUND: " + entry.name);

            log("PROJECT URL: " + projectURL.href);

            log(
                "INDEXED JSON FILES: " +
                entry.jsonFiles.length
            );

        }

    }

    /* =====================================================
       VERIFY JSON FILE

       Checks:
       - HTTP response.
       - HTML error pages.
       - JSON parsing.
       - Valid object structure.
    ===================================================== */

    async function verifyJSONFile(file) {

        log("");
        log("----------------------------------------");

        log("VERIFYING JSON FILE:");

        log(file.url);

        try {

            const response = await fetch(file.url, {

                method: "GET",

                cache: SETTINGS.CACHE

            });

            log(
                "JSON HTTP STATUS: " +
                response.status
            );

            if (!response.ok) {

                const reason =
                    "HTTP " + response.status;

                log("JSON VERIFICATION FAILED: " + reason);

                return {

                    exists: false,

                    error: reason

                };

            }

            const contentType =
                response.headers.get("content-type") || "";

            log("JSON CONTENT TYPE: " + contentType);

            if (
                contentType.includes("text/html") ||
                contentType.includes("application/xhtml+xml")
            ) {

                const reason =
                    "Server returned HTML instead of JSON.";

                log("JSON VERIFICATION FAILED: " + reason);

                return {

                    exists: false,

                    error: reason

                };

            }

            const data = await response.json();

            if (
                data === null ||
                typeof data !== "object" ||
                Array.isArray(data)
            ) {

                const reason =
                    "JSON does not contain a valid object.";

                log("JSON VERIFICATION FAILED: " + reason);

                return {

                    exists: false,

                    error: reason

                };

            }

            log("JSON VERIFIED SUCCESSFULLY.");

            return {

                exists: true,

                url: file.url,

                filename: file.filename,

                data

            };

        } catch (error) {

            log(
                "JSON VERIFICATION ERROR: " +
                error.message
            );

            return {

                exists: false,

                error: error.message

            };

        }

    }

    /* =====================================================
       SCAN PROJECT JSON FILES

       Reads ONLY paths supplied by project-index.json.

       No folder enumeration takes place.
    ===================================================== */

    async function scanProject(project, indexEntry) {

        log("");
        log("========================================");

        log("SCANNING PROJECT: " + project.name);

        log("PROJECT URL: " + project.url);

        const directories = new Map();

        directories.set(project.url, {

            url: project.url,

            name: project.name

        });

        for (const file of indexEntry.jsonFiles) {

            const fileURL = resolveIndexPath(
                project.url,
                file.relativePath,
                "JSON file"
            );

            const directoryURL = file.subfolder
                ? resolveIndexPath(
                    project.url,
                    file.subfolder + "/",
                    "JSON directory"
                )
                : new URL(project.url);

            directories.set(directoryURL.href, {

                url: directoryURL.href,

                name: file.subfolder || project.name

            });

            log("");
            log("INDEXED FILE: " + file.relativePath);

            const result = await verifyJSONFile({

                url: fileURL.href,

                filename: file.filename

            });

            if (!result.exists) {

                project.failedFiles.push({

                    url: fileURL.href,

                    error: result.error

                });

                continue;

            }

            const discoveredFile = {

                url: result.url,

                folder: project.url,

                filename: result.filename

            };

            discoveredProjectFiles.push(
                discoveredFile
            );

            project.jsonFiles.push(
                discoveredFile.url
            );

            project.jsonCount++;

            log("VERIFIED JSON ADDED TO DISCOVERY RESULTS.");

        }

        project.directoriesChecked =
            directories.size;

        const failedDirectoryURLs = new Set(
            project.failedFiles.map(file =>
                new URL(file.url).pathname
                    .split("/")
                    .slice(0, -1)
                    .join("/")
            )
        );

        for (const directory of directories.values()) {

            const directoryPath =
                new URL(directory.url).pathname;

            const hasSuccessfulFile =
                project.jsonFiles.some(fileURL => {

                    return new URL(fileURL)
                        .pathname
                        .startsWith(directoryPath);

                });

            const hasFailedFile =
                project.failedFiles.some(file => {

                    return new URL(file.url)
                        .pathname
                        .split("/")
                        .slice(0, -1)
                        .join("/") === directoryPath.replace(/\/$/, "");

                });

            if (hasSuccessfulFile) {

                project.successfulDirectories++;

            } else if (hasFailedFile) {

                project.failedDirectories.push({

                    url: directory.url,

                    error: "No indexed JSON file in this directory could be verified."

                });

            }

        }

        updateProjectStatus(project);

    }

    /* =====================================================
       UPDATE PROJECT STATUS
    ===================================================== */

    function updateProjectStatus(project) {

        if (
            project.jsonCandidates > 0 &&
            project.jsonCount === 0
        ) {

            project.status = "SCAN FAILED";

        } else if (project.jsonCount > 0) {

            project.status = "JSON FILES FOUND";

        } else {

            project.status = "NO JSON FILES FOUND";

        }

        log("PROJECT STATUS: " + project.status);

        log(
            "JSON CANDIDATES: " +
            project.jsonCandidates
        );

        log(
            "VERIFIED JSON COUNT: " +
            project.jsonCount
        );

    }

    /* =====================================================
       GENERATE FINAL REPORT
    ===================================================== */

    function generateFinalReport() {

        const totalJSON =
            discoveredProjectFiles.length;

        const totalDirectories =
            discoveredFolders.reduce(
                (sum, project) =>
                    sum + project.directoriesChecked,
                0
            );

        const failedDirectories =
            discoveredFolders.reduce(
                (sum, project) =>
                    sum + project.failedDirectories.length,
                0
            );

        const failedFiles =
            discoveredFolders.reduce(
                (sum, project) =>
                    sum + project.failedFiles.length,
                0
            );

        const totalCandidates =
            discoveredFolders.reduce(
                (sum, project) =>
                    sum + project.jsonCandidates,
                0
            );

        const totalSubfolders =
            discoveredFolders.reduce(
                (sum, project) =>
                    sum + project.nestedFolders.length,
                0
            );

        log("");
        log("========================================");

        log("FINAL DISCOVERY SUMMARY");

        log("========================================");

        log("DISCOVERY METHOD: MANUAL PROJECT INDEX");

        log("PROJECT INDEX: " + indexFileURL.href);

        log(
            "PROJECTS FOUND: " +
            discoveredFolders.length
        );

        log("SUBFOLDERS REFERENCED: " + totalSubfolders);

        log(
            "PROJECTS WITH JSON: " +
            discoveredFolders.filter(
                project => project.jsonCount > 0
            ).length
        );

        log(
            "PROJECTS WITHOUT VERIFIED JSON: " +
            discoveredFolders.filter(
                project => project.jsonCount === 0
            ).length
        );

        log("JSON CANDIDATES: " + totalCandidates);

        log("VERIFIED JSON FILES: " + totalJSON);

        log("DIRECTORIES REFERENCED: " + totalDirectories);

        log("FAILED DIRECTORIES: " + failedDirectories);

        log("FAILED JSON VERIFICATIONS: " + failedFiles);

        log("");
        log("PROJECT-BY-PROJECT RESULTS");

        for (const project of discoveredFolders) {

            log("");
            log("----------------------------------------");

            log("PROJECT: " + project.name);

            log("PROJECT URL: " + project.url);

            log("STATUS: " + project.status);

            log(
                "JSON CANDIDATES: " +
                project.jsonCandidates
            );

            log(
                "VERIFIED JSON COUNT: " +
                project.jsonCount
            );

            log(
                "DIRECTORIES REFERENCED: " +
                project.directoriesChecked
            );

            log("INDEXED SUBFOLDERS:");

            if (project.nestedFolders.length) {

                for (const folder of project.nestedFolders) {

                    log(
                        folder.name + " | " + folder.url
                    );

                }

            } else {

                log("NONE");

            }

            log("VERIFIED JSON FILES:");

            if (project.jsonFiles.length) {

                for (const file of project.jsonFiles) {

                    log(file);

                }

            } else {

                log("NONE");

            }

            log("FAILED JSON FILES:");

            if (project.failedFiles.length) {

                for (const failure of project.failedFiles) {

                    log("URL: " + failure.url);

                    log("REASON: " + failure.error);

                }

            } else {

                log("NONE");

            }

        }

        log("");
        log("========================================");

        log("ALL VERIFIED JSON FILES");

        log("========================================");

        for (const file of discoveredProjectFiles) {

            log(
                file.filename + " | " + file.url
            );

        }

        log("");
        log("DISCOVERY RULES");

        log("The manual project index is the source of truth.");

        log("The index is read-only.");

        log("No index file is generated.");

        log("No directory listing is requested.");

        log("No GitHub API requests are made.");

        log("Only indexed JSON files are fetched.");

        log("Project-root JSON files are supported.");

        log("Immediate project subfolder JSON files are supported.");

        log("Deeper nested JSON paths are rejected.");

        log("JSON files must pass HTTP and JSON verification.");

        log("Unverified files are excluded from discovery results.");

        return totalJSON;

    }

    /* =====================================================
       MAIN PRIVATE DISCOVERY OPERATION

       Runs automatically once.
    ===================================================== */

    async function runDiscovery() {

        if (scanStarted) {

            return discoveredProjectFiles.map(file => ({
                ...file
            }));

        }

        scanStarted = true;

        isScanning = true;

        scanCompleted = false;

        scanError = null;

        discoveredFolders = [];

        discoveredProjectFiles = [];

        reportLines = [];

        try {

            log("PROJECT DISCOVERY STARTED");

            log("DATE: " + new Date().toISOString());

            log("SCAN DEPTH: 2");

            log("RECURSIVE SCANNING: FALSE");

            log("DISCOVERY METHOD: MANUAL PROJECT INDEX");

            log("GITHUB API: DISABLED");

            log("DIRECTORY LISTING: DISABLED");

            log("INDEX GENERATION: DISABLED");

            log("");

            const rootURL = locateProjectFolder();

            log("PROJECT ROOT: " + rootURL);

            log("PROJECT INDEX: " + indexFileURL.href);

            /* =============================================
               READ MANUAL PROJECT INDEX
            ============================================= */

            const indexEntries = await fetchProjectIndex();

            /* =============================================
               CREATE PROJECT RECORDS
            ============================================= */

            createProjectRecords(indexEntries);

            log("");

            log(
                "TOTAL INDEXED PROJECTS: " +
                discoveredFolders.length
            );

            /* =============================================
               SCAN EVERY INDEXED PROJECT
            ============================================= */

            for (
                let i = 0;
                i < discoveredFolders.length;
                i++
            ) {

                await scanProject(
                    discoveredFolders[i],
                    validateProjectEntry(indexEntries[i], i)
                );

            }

            /* =============================================
               FINAL REPORT
            ============================================= */

            generateFinalReport();

            scanCompleted = true;

            log("");

            log("PROJECT DISCOVERY COMPLETED SUCCESSFULLY");

            log(
                "FINAL VERIFIED JSON COUNT: " +
                discoveredProjectFiles.length
            );

            return discoveredProjectFiles.map(file => ({
                ...file
            }));

        } catch (error) {

            scanError = error.message;

            log("");

            log("PROJECT DISCOVERY FAILED");

            log("ERROR: " + error.message);

            console.error(
                "PROJECT DISCOVERY FAILED:",
                error
            );

            throw error;

        } finally {

            isScanning = false;

        }

    }

    /* =====================================================
       PUBLIC READ-ONLY API

       Preserves the existing public API.
    ===================================================== */

    const publicAPI = Object.freeze({

        getDiscoveredFolders() {

            return discoveredFolders.map(project => ({

                ...project,

                jsonFiles: project.jsonFiles.slice(),

                nestedFolders:
                    project.nestedFolders.map(item => ({
                        ...item
                    })),

                failedDirectories:
                    project.failedDirectories.map(item => ({
                        ...item
                    })),

                failedFiles:
                    project.failedFiles.map(item => ({
                        ...item
                    }))

            }));

        },

        getDiscoveredProjectFiles() {

            return discoveredProjectFiles.map(file => ({
                ...file
            }));

        },

        getDiscoveryReport() {

            return reportLines.join("\n");

        },

        getProjectFolderURL() {

            return projectFolderURL
                ? projectFolderURL.href
                : null;

        },

        isScanning() {

            return isScanning;

        },

        isScanStarted() {

            return scanStarted;

        },

        isScanCompleted() {

            return scanCompleted;

        },

        getScanError() {

            return scanError;

        }

    });

    /* =====================================================
       AUTOMATIC PRIVATE STARTUP

       Discovery starts once when this script loads.

       No other script can restart discovery.
    ===================================================== */

    discoveryPromise = runDiscovery();

    discoveryPromise.catch(error => {

        console.error(
            "PROJECT LOADER AUTOMATIC DISCOVERY ERROR:",
            error
        );

    });

    return publicAPI;

})();
