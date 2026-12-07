
"use strict";

/* =========================================================
   PROJECT JSON FILE LOCATOR

   SELF-CONTAINED PRIVATE DISCOVERY SYSTEM

   LOCAL SERVER + GITHUB PAGES

   RESPONSIBILITIES:
   01. Automatically start discovery when this script loads.
   02. Locate projects/ relative to this script.
   03. Discover every direct project folder.
   04. Scan each project folder for JSON files.
   05. Scan immediate subfolders for JSON files.
   06. Verify JSON files.
   07. Count verified JSON files.
   08. Maintain the complete discovery report.
   09. Provide read-only results to other scripts.

   LOCAL SERVER:
   - Uses HTML directory listings.
   - Preserves the existing directory discovery system.

   GITHUB PAGES:
   - Uses the public GitHub Contents API for directory listings.
   - Fetches actual JSON files from GitHub Pages.
   - Does not require authentication.
   - Does not require an index file.

   PRIVATE:
   - Discovery functions remain inside this closure.
   - No public discovery-start function exists.
   - No public discovery-restart function exists.
   - No other script can start another scan.

   DOES NOT:
   - Create project cards.
   - Create iframes.
   - Modify project information.
   - Modify JSON files.
   - Scan deeper nested folders.
   - Depend on a debug script.
========================================================= */

window.ProjectLoader = (() => {

    /* =====================================================
       SETTINGS
    ===================================================== */

    const SETTINGS = Object.freeze({

        FOLDERS_BACK: 3,

        PROJECT_FOLDER: "projects",

        CACHE: "no-store",

        GITHUB_OWNER: "bricemcrae2211",

        GITHUB_REPOSITORY:
            "BriceMcRae-Development-Portfolio.io",

        GITHUB_BRANCH: "main"

    });

    /* =====================================================
       PRIVATE STATE
    ===================================================== */

    let projectFolderURL = null;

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
       HOST DETECTION

       GitHub Pages:
       username.github.io/repository/

       Local Server:
       localhost / 127.0.0.1
    ===================================================== */

    function isGitHubPages() {

        const hostname =
            window.location.hostname.toLowerCase();

        return (
            hostname === "github.io" ||
            hostname.endsWith(".github.io")
        );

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

       Goes back three folders from this script,
       then enters projects/.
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

        return projectFolderURL.href;

    }

    /* =====================================================
       BUILD GITHUB API DIRECTORY URL

       Example:
       projects/
       projects/AnchorRouglike/
       projects/AnchorRouglike/Information/

       Each request lists the actual directory contents.
    ===================================================== */

    function getGitHubAPIURL(repositoryPath) {

        const encodedPath = repositoryPath
            .split("/")
            .filter(Boolean)
            .map(segment => encodeURIComponent(segment))
            .join("/");

        const url =
            "https://api.github.com/repos/" +
            SETTINGS.GITHUB_OWNER + "/" +
            SETTINGS.GITHUB_REPOSITORY +
            "/contents/" +
            encodedPath +
            "?ref=" +
            encodeURIComponent(SETTINGS.GITHUB_BRANCH);

        return url;

    }

    /* =====================================================
       BUILD PUBLISHED GITHUB PAGES FILE URL

       GitHub API paths are relative to the repository root.

       The website URLs are relative to projects/.
    ===================================================== */

    function getPublishedFileURL(repositoryPath) {

        const projectPrefix =
            SETTINGS.PROJECT_FOLDER + "/";

        if (!repositoryPath.startsWith(projectPrefix)) {

            throw new Error(
                "File is outside the projects directory: " +
                repositoryPath
            );

        }

        const relativePath = repositoryPath.slice(
            projectPrefix.length
        );

        const encodedPath = relativePath
            .split("/")
            .map(segment => encodeURIComponent(segment))
            .join("/");

        return new URL(
            encodedPath,
            projectFolderURL
        ).href;

    }

    /* =====================================================
       FETCH GITHUB DIRECTORY LISTING

       Uses the public GitHub Contents API.

       Returns the actual files and folders contained
       directly inside the requested directory.
    ===================================================== */

    async function fetchGitHubDirectory(repositoryPath) {

        const apiURL = getGitHubAPIURL(repositoryPath);

        log("");
        log("CHECKING GITHUB DIRECTORY:");

        log(repositoryPath);

        log("GITHUB API URL: " + apiURL);

        const response = await fetch(apiURL, {

            method: "GET",

            cache: SETTINGS.CACHE,

            headers: {

                "Accept": "application/vnd.github+json"

            }

        });

        log(
            "GITHUB API HTTP STATUS: " +
            response.status
        );

        if (!response.ok) {

            let reason = "";

            try {

                const errorData = await response.json();

                reason = errorData.message || "";

            } catch {

                reason = "";

            }

            throw new Error(
                "GitHub directory request failed. " +
                "HTTP " + response.status +
                (reason ? " | " + reason : "") +
                " | " + repositoryPath
            );

        }

        const entries = await response.json();

        if (!Array.isArray(entries)) {

            throw new Error(
                "GitHub did not return a directory listing: " +
                repositoryPath
            );

        }

        log("GITHUB DIRECTORY ACCESS: SUCCESS");

        log("DIRECTORY ITEMS FOUND: " + entries.length);

        return entries;

    }

    /* =====================================================
       FETCH LOCAL DIRECTORY LISTING
    ===================================================== */

    async function fetchDirectory(url) {

        log("");
        log("CHECKING DIRECTORY: " + url);

        const response = await fetch(url, {

            method: "GET",

            cache: SETTINGS.CACHE

        });

        log("HTTP STATUS: " + response.status);

        if (!response.ok) {

            throw new Error(
                "HTTP " + response.status + " | " + url
            );

        }

        const contentType =
            response.headers.get("content-type") || "";

        log("CONTENT TYPE: " + contentType);

        if (
            !contentType.includes("text/html") &&
            !contentType.includes("application/xhtml+xml")
        ) {

            throw new Error(
                "Server did not return a directory listing: " +
                url
            );

        }

        log("DIRECTORY ACCESS: SUCCESS");

        return response.text();

    }

    /* =====================================================
       PARSE DIRECTORY HTML
    ===================================================== */

    function parseHTML(html) {

        return new DOMParser().parseFromString(
            html,
            "text/html"
        );

    }

    /* =====================================================
       IDENTIFY FILE PATHS
    ===================================================== */

    function isFilePath(pathname) {

        const name = pathname
            .split("/")
            .filter(Boolean)
            .pop() || "";

        return /\.[a-z0-9]{1,12}$/i.test(name);

    }

    /* =====================================================
       DISCOVER IMMEDIATE LOCAL FOLDERS
    ===================================================== */

    function findFolders(html, directoryURL) {

        const documentHTML = parseHTML(html);

        const links = documentHTML.querySelectorAll(
            "a[href]"
        );

        const root = new URL(directoryURL);

        const folders = new Map();

        log("DIRECTORY LINKS FOUND: " + links.length);

        for (const link of links) {

            const href = link.getAttribute("href");

            if (!href) continue;

            let url;

            try {

                url = new URL(href, root);

            } catch {

                log("IGNORED INVALID LINK: " + href);

                continue;
            }

            if (url.origin !== root.origin) continue;

            if (url.search || url.hash) continue;

            if (!url.pathname.startsWith(root.pathname)) {
                continue;
            }

            if (
                url.pathname === root.pathname ||
                url.pathname === root.pathname.replace(/\/$/, "")
            ) {
                continue;
            }

            if (isFilePath(url.pathname)) {

                log(
                    "IGNORED FILE, NOT A FOLDER: " +
                    url.pathname
                );

                continue;

            }

            if (!url.pathname.endsWith("/")) {

                url.pathname += "/";

            }

            const relativePath = decodeURIComponent(
                url.pathname.slice(root.pathname.length)
            );

            const name = relativePath.replace(/\/+$/, "");

            if (!name || name.includes("/")) continue;

            if (name === "." || name === "..") continue;

            if (!folders.has(url.href)) {

                folders.set(url.href, {

                    name,

                    url: url.href

                });

                log("FOLDER FOUND: " + name);

                log("FOLDER URL: " + url.href);

            }

        }

        return Array.from(folders.values());

    }

    /* =====================================================
       DISCOVER DIRECT LOCAL JSON FILES
    ===================================================== */

    function findJSONFiles(html, directoryURL) {

        const documentHTML = parseHTML(html);

        const links = documentHTML.querySelectorAll(
            "a[href]"
        );

        const root = new URL(directoryURL);

        const files = new Map();

        for (const link of links) {

            const href = link.getAttribute("href");

            if (!href) continue;

            let url;

            try {

                url = new URL(href, root);

            } catch {

                log("IGNORED INVALID FILE LINK: " + href);

                continue;
            }

            if (url.origin !== root.origin) continue;

            if (url.search || url.hash) continue;

            if (!url.pathname.startsWith(root.pathname)) {
                continue;
            }

            if (url.pathname.endsWith("/")) continue;

            const relativePath = decodeURIComponent(
                url.pathname.slice(root.pathname.length)
            );

            if (
                !relativePath ||
                relativePath.includes("/")
            ) {
                continue;
            }

            if (!/\.json$/i.test(relativePath)) continue;

            files.set(url.href, {

                url: url.href,

                filename: relativePath

            });

        }

        log("JSON CANDIDATES FOUND: " + files.size);

        for (const file of files.values()) {

            log("JSON CANDIDATE: " + file.filename);

        }

        return Array.from(files.values());

    }

    /* =====================================================
       UNIFIED DIRECTORY DISCOVERY

       LOCAL SERVER:
       Uses the existing HTML listing functions.

       GITHUB PAGES:
       Uses the public GitHub Contents API.

       Both return the same structure:

       {
           folders: [],
           files: []
       }
    ===================================================== */

    async function getDirectoryContents(
        directoryURL,
        repositoryPath
    ) {

        if (isGitHubPages()) {

            const entries = await fetchGitHubDirectory(
                repositoryPath
            );

            const folders = entries
                .filter(entry => entry.type === "dir")
                .map(entry => ({

                    name: entry.name,

                    url: new URL(
                        encodeURIComponent(entry.name) + "/",
                        directoryURL
                    ).href,

                    repositoryPath: entry.path

                }));

            const files = entries
                .filter(entry => {

                    return (
                        entry.type === "file" &&
                        /\.json$/i.test(entry.name)
                    );

                })
                .map(entry => ({

                    url: getPublishedFileURL(entry.path),

                    filename: entry.name,

                    repositoryPath: entry.path

                }));

            log("DIRECT FOLDERS FOUND: " + folders.length);

            log("DIRECT JSON FILES FOUND: " + files.length);

            for (const folder of folders) {

                log("FOLDER FOUND: " + folder.name);

            }

            for (const file of files) {

                log("JSON CANDIDATE: " + file.filename);

            }

            return {

                folders,

                files

            };

        }

        const html = await fetchDirectory(directoryURL);

        return {

            folders: findFolders(html, directoryURL),

            files: findJSONFiles(html, directoryURL)

        };

    }

    /* =====================================================
       VERIFY JSON FILE

       Fetches the actual file and parses its JSON.

       This verifies:
       - The file exists.
       - The server returned a successful response.
       - The response is not an HTML error page.
       - The JSON can actually be parsed.
       - The JSON contains an object.
    ===================================================== */

    async function verifyJSONFile(file) {

        log("");
        log("VERIFYING JSON: " + file.url);

        try {

            const response = await fetch(file.url, {

                method: "GET",

                cache: SETTINGS.CACHE

            });

            log(
                "VERIFICATION HTTP STATUS: " +
                response.status
            );

            if (!response.ok) {

                const reason = "HTTP " + response.status;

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

            log("JSON VERIFIED: " + file.url);

            return {

                exists: true,

                url: file.url,

                filename: file.filename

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
       SCAN ONE JSON DIRECTORY
    ===================================================== */

    async function scanJSONDirectory(
        url,
        project,
        repositoryPath = null
    ) {

        project.directoriesChecked++;

        log("");
        log("----------------------------------------");

        log("SCANNING JSON DIRECTORY:");

        log(url);

        try {

            const contents = await getDirectoryContents(
                url,
                repositoryPath
            );

            const candidates = contents.files;

            project.jsonCandidates += candidates.length;

            if (candidates.length === 0) {

                log("NO JSON FILES FOUND IN THIS DIRECTORY.");

            }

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

                log(
                    "VERIFIED FILE ADDED TO DISCOVERY RESULTS."
                );

            }

            project.successfulDirectories++;

            log("DIRECTORY SCAN COMPLETED: " + url);

            return contents;

        } catch (error) {

            project.failedDirectories.push({

                url,

                error: error.message

            });

            log("DIRECTORY SCAN FAILED: " + url);

            log("REASON: " + error.message);

            return null;

        }

    }

    /* =====================================================
       CREATE PROJECT RECORDS
    ===================================================== */

    function createProjectRecords(folders) {

        discoveredFolders = folders.map(folder => ({

            name: folder.name,

            url: folder.url,

            repositoryPath: folder.repositoryPath || null,

            status: "SCANNING",

            jsonCount: 0,

            jsonCandidates: 0,

            jsonFiles: [],

            directoriesChecked: 0,

            successfulDirectories: 0,

            failedDirectories: [],

            failedFiles: [],

            nestedFolders: []

        }));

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

        log(
            "PROJECT JSON CANDIDATES: " +
            project.jsonCandidates
        );

    }

    /* =====================================================
       SCAN PROJECT AND IMMEDIATE SUBFOLDERS
    ===================================================== */

    async function scanProject(project) {

        log("");
        log("========================================");

        log("PROJECT: " + project.name);

        log("PROJECT URL: " + project.url);

        log("LEVEL 1: PROJECT FOLDER");

        /* =============================================
           SCAN PROJECT ROOT
        ============================================= */

        const rootContents = await scanJSONDirectory(

            project.url,

            project,

            project.repositoryPath
                ? project.repositoryPath
                : null

        );

        log("");
        log("LEVEL 2: IMMEDIATE SUBFOLDERS");

        /* =============================================
           FIND IMMEDIATE SUBFOLDERS

           The root directory has already been fetched.
           Reuse its results instead of requesting it again.
        ============================================= */

        if (!rootContents) {

            log(
                "SUBFOLDER DISCOVERY SKIPPED: " +
                "PROJECT DIRECTORY COULD NOT BE READ."
            );

            updateProjectStatus(project);

            return;

        }

        const nested = rootContents.folders;

        project.nestedFolders = nested.map(folder => ({

            name: folder.name,

            url: folder.url,

            repositoryPath:
                folder.repositoryPath || null

        }));

        log(
            "IMMEDIATE SUBFOLDERS FOUND: " +
            nested.length
        );

        /* =============================================
           SCAN EACH IMMEDIATE SUBFOLDER
        ============================================= */

        for (const folder of project.nestedFolders) {

            log("");
            log("SUBFOLDER: " + folder.name);

            log("SUBFOLDER URL: " + folder.url);

            await scanJSONDirectory(

                folder.url,

                project,

                folder.repositoryPath

            );

        }

        updateProjectStatus(project);

    }

    /* =====================================================
       GENERATE FINAL REPORT
    ===================================================== */

    function generateFinalReport() {

        const totalJSON = discoveredProjectFiles.length;

        const totalDirectories = discoveredFolders.reduce(

            (sum, project) =>
                sum + project.directoriesChecked,

            0

        );

        const failedDirectories = discoveredFolders.reduce(

            (sum, project) =>
                sum + project.failedDirectories.length,

            0

        );

        const failedFiles = discoveredFolders.reduce(

            (sum, project) =>
                sum + project.failedFiles.length,

            0

        );

        const totalCandidates = discoveredFolders.reduce(

            (sum, project) =>
                sum + project.jsonCandidates,

            0

        );

        const totalSubfolders = discoveredFolders.reduce(

            (sum, project) =>
                sum + project.nestedFolders.length,

            0

        );

        log("");
        log("========================================");

        log("FINAL DISCOVERY SUMMARY");

        log("========================================");

        log("DISCOVERY METHOD: " +
            (isGitHubPages()
                ? "GITHUB CONTENTS API"
                : "LOCAL DIRECTORY LISTING")
        );

        log("PROJECTS FOUND: " + discoveredFolders.length);

        log("SUBFOLDERS FOUND: " + totalSubfolders);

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

            log(
                "DIRECTORIES CHECKED: " +
                project.directoriesChecked
            );

            log("IMMEDIATE SUBFOLDERS:");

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

            log(
                file.filename + " | " + file.url
            );

        }

        log("");
        log("SCAN RULES");

        log("Every direct folder in projects/ is a project.");

        log("The project folder itself is scanned.");

        log("Immediate project subfolders are scanned.");

        log("Deeper nested folders are not scanned.");

        log("Only JSON files are considered.");

        log("JSON files are verified using GET and JSON parsing.");

        log("Unverified JSON files are excluded from results.");

        log("Projects are retained even when they contain no JSON.");

        return totalJSON;

    }

    /* =====================================================
       MAIN PRIVATE DISCOVERY OPERATION

       This function cannot be called by other scripts.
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

            log("PROJECT RULE: EVERY DIRECT FOLDER IS A PROJECT.");

            log(
                "JSON RULE: PROJECT FOLDER AND IMMEDIATE SUBFOLDERS."
            );

            log(
                "DISCOVERY METHOD: " +
                (isGitHubPages()
                    ? "GITHUB CONTENTS API"
                    : "LOCAL DIRECTORY LISTING")
            );

            const rootURL = locateProjectFolder();

            log("");

            log("PROJECT ROOT: " + rootURL);

            /* =============================================
               DISCOVER DIRECT PROJECT FOLDERS
            ============================================= */

            const rootContents = await getDirectoryContents(

                rootURL,

                SETTINGS.PROJECT_FOLDER

            );

            const folders = rootContents.folders;

            createProjectRecords(folders);

            log("");

            log(
                "TOTAL PROJECT FOLDERS FOUND: " +
                folders.length
            );

            /* =============================================
               SCAN EVERY PROJECT
            ============================================= */

            for (const project of discoveredFolders) {

                await scanProject(project);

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

       No public start, restart, or stop functions.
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

       This is the only place discovery starts.

       Runs once when this script loads.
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
