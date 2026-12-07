
"use strict";

/* =========================================================
   PROJECT JSON FILE LOCATOR

   GITHUB PAGES + LOCAL SERVER

   GITHUB PAGES:
   - Reads projects/project-index.json.
   - Does not use the GitHub API.
   - Discovers every direct project folder listed in the index.
   - Reads JSON files in each project folder and its
     immediate subfolders.

   LOCAL SERVER:
   - First tries the project index.
   - If no index exists, falls back to directory scanning.

   PRIVATE:
   - Discovery starts automatically once.
   - No public start, restart, or stop functions.
   - Public API is read-only.

   SCAN DEPTH:
   - Project folder.
   - Immediate project subfolders.
   - No deeper folders.
========================================================= */

window.ProjectLoader = (() => {

    /* =====================================================
       SETTINGS
    ===================================================== */

    const SETTINGS = Object.freeze({
        FOLDERS_BACK: 3,
        PROJECT_FOLDER: "projects",
        INDEX_FILENAME: "project-index.json",
        CACHE: "no-store"
    });

    /* =====================================================
       PRIVATE STATE
    ===================================================== */

    let projectFolderURL = null;
    let indexURL = null;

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
                const url = new URL(item.src, document.baseURI);

                return url.pathname.endsWith("/project-loader.js");

            } catch {
                return false;
            }
        });

        if (!script) {
            throw new Error("Could not locate project-loader.js.");
        }

        return new URL(script.src, document.baseURI);
    }

    /* =====================================================
       LOCATE PROJECT DIRECTORY

       Three folders back from this script, then projects/.
    ===================================================== */

    function locateProjectFolder() {

        const scriptURL = getScriptURL();

        const repositoryRoot = new URL(
            "../".repeat(SETTINGS.FOLDERS_BACK),
            scriptURL
        );

        projectFolderURL = new URL(
            SETTINGS.PROJECT_FOLDER + "/",
            repositoryRoot
        );

        indexURL = new URL(
            SETTINGS.INDEX_FILENAME,
            projectFolderURL
        );

        return projectFolderURL.href;
    }

    /* =====================================================
       HOST DETECTION
    ===================================================== */

    function isGitHubPages() {

        return (
            window.location.hostname === "github.io" ||
            window.location.hostname.endsWith(".github.io")
        );
    }

    /* =====================================================
       FETCH TEXT
    ===================================================== */

    async function fetchText(url) {

        log("");
        log("FETCHING: " + url);

        const response = await fetch(url, {
            method: "GET",
            cache: SETTINGS.CACHE
        });

        log("HTTP STATUS: " + response.status);

        if (!response.ok) {
            throw new Error("HTTP " + response.status + " | " + url);
        }

        return response.text();
    }

    /* =====================================================
       FETCH PROJECT INDEX

       This is the discovery method used by GitHub Pages.
    ===================================================== */

    async function fetchProjectIndex() {

        log("");
        log("========================================");
        log("CHECKING PROJECT INDEX");
        log("========================================");

        log("INDEX URL: " + indexURL.href);

        const response = await fetch(indexURL.href, {
            method: "GET",
            cache: SETTINGS.CACHE
        });

        log("INDEX HTTP STATUS: " + response.status);

        if (!response.ok) {
            throw new Error(
                "PROJECT INDEX HTTP " +
                response.status +
                " | " +
                indexURL.href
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
                "Project index returned HTML instead of JSON."
            );
        }

        const index = await response.json();

        if (
            !index ||
            !Array.isArray(index.projects)
        ) {
            throw new Error(
                "Invalid project-index.json format. " +
                "Expected an object containing a projects array."
            );
        }

        log("PROJECT INDEX LOADED SUCCESSFULLY.");

        log("PROJECT ENTRIES: " + index.projects.length);

        return index;
    }

    /* =====================================================
       NORMALIZE INDEX URL

       Accepts:
       - Relative paths such as AnchorRouglike/project.json
       - Absolute URLs on this same website

       Rejects external URLs and paths outside projects/.
    ===================================================== */

    function normalizeProjectURL(value) {

        if (typeof value !== "string" || !value.trim()) {
            throw new Error("Project index contains an invalid URL.");
        }

        const url = new URL(value, projectFolderURL);

        if (url.origin !== projectFolderURL.origin) {
            throw new Error("External project URLs are not allowed: " + value);
        }

        if (!url.pathname.startsWith(projectFolderURL.pathname)) {
            throw new Error("Project URL is outside the projects folder: " + value);
        }

        return url.href;
    }

    /* =====================================================
       VERIFY JSON FILE

       Fetch and parse the actual JSON.
       This is more reliable than relying on HEAD requests.
    ===================================================== */

    async function verifyJSONFile(file) {

        log("");
        log("VERIFYING JSON: " + file.url);

        try {

            const response = await fetch(file.url, {
                method: "GET",
                cache: SETTINGS.CACHE
            });

            log("VERIFICATION HTTP STATUS: " + response.status);

            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }

            const contentType =
                response.headers.get("content-type") || "";

            if (
                contentType.includes("text/html") ||
                contentType.includes("application/xhtml+xml")
            ) {
                throw new Error("Server returned HTML instead of JSON.");
            }

            const data = await response.json();

            if (
                data === null ||
                typeof data !== "object"
            ) {
                throw new Error("JSON file does not contain a valid object.");
            }

            log("JSON VERIFIED: " + file.url);

            return {
                exists: true,
                url: file.url,
                filename: file.filename
            };

        } catch (error) {

            log("JSON VERIFICATION FAILED: " + error.message);

            return {
                exists: false,
                error: error.message
            };
        }
    }

    /* =====================================================
       CREATE PROJECT RECORDS FROM INDEX
    ===================================================== */

    function createRecordsFromIndex(index) {

        discoveredFolders = index.projects.map((entry, indexNumber) => {

            if (!entry || typeof entry !== "object") {
                throw new Error(
                    "Invalid project entry at index " + indexNumber
                );
            }

            const projectURL = normalizeProjectURL(entry.url);

            const projectName =
                typeof entry.name === "string" && entry.name.trim()
                    ? entry.name.trim()
                    : decodeURIComponent(
                        new URL(projectURL).pathname
                            .replace(/\/$/, "")
                            .split("/")
                            .pop()
                    );

            const nestedFolders = Array.isArray(entry.nestedFolders)
                ? entry.nestedFolders.map(folder => ({
                    name: String(folder.name || ""),
                    url: normalizeProjectURL(folder.url)
                }))
                : [];

            const files = Array.isArray(entry.files)
                ? entry.files
                : [];

            return {
                name: projectName,
                url: projectURL,
                status: "SCANNING",
                jsonCount: 0,
                jsonCandidates: files.length,
                jsonFiles: [],
                directoriesChecked: 1 + nestedFolders.length,
                successfulDirectories: 0,
                failedDirectories: [],
                failedFiles: [],
                nestedFolders,
                indexedFiles: files
            };
        });
    }

    /* =====================================================
       SCAN PROJECT FROM INDEX
    ===================================================== */

    async function scanIndexedProject(project) {

        log("");
        log("========================================");
        log("PROJECT: " + project.name);
        log("PROJECT URL: " + project.url);
        log("SOURCE: PROJECT INDEX");
        log("========================================");

        const checkedDirectories = new Set();

        for (const entry of project.indexedFiles) {

            try {

                if (!entry || typeof entry !== "object") {
                    throw new Error("Invalid JSON file entry in project index.");
                }

                const fileURL = normalizeProjectURL(entry.url);

                const filename =
                    typeof entry.filename === "string" && entry.filename.trim()
                        ? entry.filename
                        : decodeURIComponent(
                            new URL(fileURL).pathname.split("/").pop()
                        );

                const directoryURL = new URL(".", fileURL).href;

                checkedDirectories.add(directoryURL);

                if (!/\.json$/i.test(filename)) {
                    log("IGNORED NON-JSON FILE: " + filename);
                    continue;
                }

                const result = await verifyJSONFile({
                    url: fileURL,
                    filename
                });

                if (!result.exists) {

                    project.failedFiles.push({
                        url: fileURL,
                        error: result.error
                    });

                    continue;
                }

                const file = {
                    url: result.url,
                    folder: project.url,
                    filename: result.filename
                };

                discoveredProjectFiles.push(file);
                project.jsonFiles.push(file.url);
                project.jsonCount++;

            } catch (error) {

                project.failedFiles.push({
                    url: entry && entry.url ? String(entry.url) : "",
                    error: error.message
                });

                log("INDEX FILE ENTRY FAILED: " + error.message);
            }
        }

        project.directoriesChecked = Math.max(
            project.directoriesChecked,
            checkedDirectories.size
        );

        project.successfulDirectories =
            project.directoriesChecked -
            project.failedDirectories.length;

        updateProjectStatus(project);
    }

    /* =====================================================
       LOCAL SERVER DIRECTORY SCANNING

       Used only when no project index is available
       and the site is not running on GitHub Pages.
    ===================================================== */

    function parseHTML(html) {

        return new DOMParser().parseFromString(
            html,
            "text/html"
        );
    }

    function isFilePath(pathname) {

        const name = pathname
            .split("/")
            .filter(Boolean)
            .pop() || "";

        return /\.[a-z0-9]{1,12}$/i.test(name);
    }

    function findFolders(html, directoryURL) {

        const parsed = parseHTML(html);
        const links = parsed.querySelectorAll("a[href]");
        const root = new URL(directoryURL);
        const folders = new Map();

        for (const link of links) {

            const href = link.getAttribute("href");

            if (!href) continue;

            let url;

            try {
                url = new URL(href, root);
            } catch {
                continue;
            }

            if (url.origin !== root.origin) continue;
            if (url.search || url.hash) continue;
            if (!url.pathname.startsWith(root.pathname)) continue;

            if (
                url.pathname === root.pathname ||
                url.pathname === root.pathname.replace(/\/$/, "")
            ) {
                continue;
            }

            if (isFilePath(url.pathname)) continue;

            if (!url.pathname.endsWith("/")) {
                url.pathname += "/";
            }

            const relativePath = decodeURIComponent(
                url.pathname.slice(root.pathname.length)
            );

            const name = relativePath.replace(/\/+$/, "");

            if (!name || name.includes("/")) continue;
            if (name === "." || name === "..") continue;

            folders.set(url.href, {
                name,
                url: url.href
            });
        }

        return Array.from(folders.values());
    }

    function findJSONFiles(html, directoryURL) {

        const parsed = parseHTML(html);
        const links = parsed.querySelectorAll("a[href]");
        const root = new URL(directoryURL);
        const files = new Map();

        for (const link of links) {

            const href = link.getAttribute("href");

            if (!href) continue;

            let url;

            try {
                url = new URL(href, root);
            } catch {
                continue;
            }

            if (url.origin !== root.origin) continue;
            if (url.search || url.hash) continue;
            if (!url.pathname.startsWith(root.pathname)) continue;
            if (url.pathname.endsWith("/")) continue;

            const relativePath = decodeURIComponent(
                url.pathname.slice(root.pathname.length)
            );

            if (!relativePath || relativePath.includes("/")) continue;
            if (!/\.json$/i.test(relativePath)) continue;

            files.set(url.href, {
                url: url.href,
                filename: relativePath
            });
        }

        return Array.from(files.values());
    }

    async function fetchDirectory(url) {

        log("");
        log("CHECKING DIRECTORY: " + url);

        const html = await fetchText(url);

        log("DIRECTORY ACCESS: SUCCESS");

        return html;
    }

    async function scanLocalJSONDirectory(url, project) {

        project.directoriesChecked++;

        try {

            const html = await fetchDirectory(url);
            const candidates = findJSONFiles(html, url);

            project.jsonCandidates += candidates.length;

            for (const candidate of candidates) {

                const result = await verifyJSONFile(candidate);

                if (!result.exists) {

                    project.failedFiles.push({
                        url: candidate.url,
                        error: result.error
                    });

                    continue;
                }

                const file = {
                    url: result.url,
                    folder: project.url,
                    filename: result.filename
                };

                discoveredProjectFiles.push(file);
                project.jsonFiles.push(file.url);
                project.jsonCount++;
            }

            project.successfulDirectories++;

        } catch (error) {

            project.failedDirectories.push({
                url,
                error: error.message
            });

            log("DIRECTORY SCAN FAILED: " + error.message);
        }
    }

    async function scanLocalProject(project) {

        log("");
        log("========================================");
        log("PROJECT: " + project.name);
        log("PROJECT URL: " + project.url);
        log("SOURCE: LOCAL DIRECTORY LISTING");
        log("========================================");

        await scanLocalJSONDirectory(project.url, project);

        try {

            const html = await fetchDirectory(project.url);
            const nested = findFolders(html, project.url);

            project.nestedFolders = nested.map(folder => ({
                name: folder.name,
                url: folder.url
            }));

            for (const folder of nested) {
                await scanLocalJSONDirectory(folder.url, project);
            }

        } catch (error) {

            project.failedDirectories.push({
                url: project.url,
                error: error.message
            });

            log("SUBFOLDER DISCOVERY FAILED: " + error.message);
        }

        updateProjectStatus(project);
    }

    async function runLocalDirectoryDiscovery() {

        log("");
        log("USING LOCAL DIRECTORY SCANNING.");

        const rootHTML = await fetchDirectory(projectFolderURL.href);
        const folders = findFolders(rootHTML, projectFolderURL.href);

        discoveredFolders = folders.map(folder => ({
            name: folder.name,
            url: folder.url,
            status: "SCANNING",
            jsonCount: 0,
            jsonCandidates: 0,
            jsonFiles: [],
            directoriesChecked: 0,
            successfulDirectories: 0,
            failedDirectories: [],
            failedFiles: [],
            nestedFolders: [],
            indexedFiles: []
        }));

        log("PROJECT FOLDERS FOUND: " + folders.length);

        for (const project of discoveredFolders) {
            await scanLocalProject(project);
        }
    }

    /* =====================================================
       UPDATE PROJECT STATUS
    ===================================================== */

    function updateProjectStatus(project) {

        if (project.successfulDirectories === 0) {
            project.status = "SCAN FAILED";
        } else if (project.jsonCount > 0) {
            project.status = "JSON FILES FOUND";
        } else {
            project.status = "NO JSON FILES FOUND";
        }

        log("PROJECT STATUS: " + project.status);
        log("PROJECT JSON COUNT: " + project.jsonCount);
        log("PROJECT JSON CANDIDATES: " + project.jsonCandidates);
    }

    /* =====================================================
       FINAL REPORT
    ===================================================== */

    function generateFinalReport() {

        const totalJSON = discoveredProjectFiles.length;

        const totalDirectories = discoveredFolders.reduce(
            (sum, project) => sum + project.directoriesChecked,
            0
        );

        const failedDirectories = discoveredFolders.reduce(
            (sum, project) => sum + project.failedDirectories.length,
            0
        );

        const failedFiles = discoveredFolders.reduce(
            (sum, project) => sum + project.failedFiles.length,
            0
        );

        const totalCandidates = discoveredFolders.reduce(
            (sum, project) => sum + project.jsonCandidates,
            0
        );

        log("");
        log("========================================");
        log("FINAL DISCOVERY SUMMARY");
        log("========================================");

        log("PROJECTS FOUND: " + discoveredFolders.length);

        log(
            "PROJECTS WITH JSON: " +
            discoveredFolders.filter(project => project.jsonCount > 0).length
        );

        log(
            "PROJECTS WITHOUT VERIFIED JSON: " +
            discoveredFolders.filter(project => project.jsonCount === 0).length
        );

        log("JSON CANDIDATES FOUND: " + totalCandidates);
        log("TOTAL JSON FILES VERIFIED: " + totalJSON);
        log("DIRECTORIES CHECKED: " + totalDirectories);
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
            log("JSON CANDIDATES: " + project.jsonCandidates);
            log("VERIFIED JSON COUNT: " + project.jsonCount);
            log("DIRECTORIES CHECKED: " + project.directoriesChecked);

            log("IMMEDIATE SUBFOLDERS:");

            if (project.nestedFolders.length) {
                for (const folder of project.nestedFolders) {
                    log(folder.name + " | " + folder.url);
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

            log("FAILED DIRECTORIES:");

            if (project.failedDirectories.length) {
                for (const failure of project.failedDirectories) {
                    log("URL: " + failure.url);
                    log("REASON: " + failure.error);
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
            log(file.filename + " | " + file.url);
        }

        log("");
        log("SCAN RULES");
        log("Every direct folder in projects/ is a project.");
        log("The project folder itself is scanned.");
        log("Immediate project subfolders are scanned.");
        log("Deeper nested folders are not scanned.");
        log("Only JSON files are considered.");
        log("JSON files are verified by fetching and parsing them.");
        log("Unverified JSON files are excluded from results.");
        log("Projects are retained even when they contain no JSON.");

        return totalJSON;
    }

    /* =====================================================
       PRIVATE DISCOVERY
    ===================================================== */

    async function runDiscovery() {

        if (scanStarted) {
            return discoveredProjectFiles.map(file => ({ ...file }));
        }

        scanStarted = true;
        isScanning = true;
        scanCompleted = false;
        scanError = null;

        discoveredFolders = [];
        discoveredProjectFiles = [];
        reportLines = [];

        log("PROJECT DISCOVERY STARTED");
        log("DATE: " + new Date().toISOString());
        log("SCAN DEPTH: 2");
        log("RECURSIVE SCANNING: FALSE");
        log("PROJECT RULE: EVERY DIRECT FOLDER IS A PROJECT.");
        log("JSON RULE: PROJECT FOLDER AND IMMEDIATE SUBFOLDERS.");

        try {

            locateProjectFolder();

            log("");
            log("PROJECT ROOT: " + projectFolderURL.href);
            log("PROJECT INDEX: " + indexURL.href);

            let index = null;

            try {

                index = await fetchProjectIndex();

            } catch (indexError) {

                log("");
                log("PROJECT INDEX COULD NOT BE LOADED.");
                log("REASON: " + indexError.message);

                if (isGitHubPages()) {
                    throw new Error(
                        "GitHub Pages requires " +
                        SETTINGS.PROJECT_FOLDER + "/" +
                        SETTINGS.INDEX_FILENAME +
                        ". The index was not found or was invalid. " +
                        "Check the GitHub Actions workflow and wait for it to publish."
                    );
                }

                log("NOT GITHUB PAGES: TRYING LOCAL DIRECTORY SCANNING.");
            }

            if (index) {

                createRecordsFromIndex(index);

                for (const project of discoveredFolders) {
                    await scanIndexedProject(project);
                }

            } else {

                await runLocalDirectoryDiscovery();
            }

            generateFinalReport();

            scanCompleted = true;

            log("");
            log("PROJECT DISCOVERY COMPLETED SUCCESSFULLY");
            log("FINAL VERIFIED JSON COUNT: " + discoveredProjectFiles.length);

            return discoveredProjectFiles.map(file => ({ ...file }));

        } catch (error) {

            scanError = error.message;

            log("");
            log("PROJECT DISCOVERY FAILED");
            log("ERROR: " + error.message);

            console.error("PROJECT DISCOVERY FAILED:", error);

            throw error;

        } finally {

            isScanning = false;
        }
    }

    /* =====================================================
       PUBLIC READ-ONLY API
    ===================================================== */

    const publicAPI = Object.freeze({

        getDiscoveredFolders() {

            return discoveredFolders.map(project => ({

                ...project,

                jsonFiles: project.jsonFiles.slice(),

                nestedFolders: project.nestedFolders.map(item => ({
                    ...item
                })),

                failedDirectories: project.failedDirectories.map(item => ({
                    ...item
                })),

                failedFiles: project.failedFiles.map(item => ({
                    ...item
                })),

                indexedFiles: undefined

            }));
        },

        getDiscoveredProjectFiles() {

            return discoveredProjectFiles.map(file => ({ ...file }));
        },

        getDiscoveryReport() {
            return reportLines.join("\n");
        },

        getProjectFolderURL() {
            return projectFolderURL ? projectFolderURL.href : null;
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
    ===================================================== */

    discoveryPromise = runDiscovery();

    discoveryPromise.catch(error => {
        console.error("PROJECT LOADER AUTOMATIC DISCOVERY ERROR:", error);
    });

    return publicAPI;

})();
