
"use strict";

/* =========================================================
   PROJECT JSON FILE LOCATOR

   SELF-CONTAINED PRIVATE DISCOVERY SYSTEM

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
        CACHE: "no-store"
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
       FETCH DIRECTORY LISTING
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

       project.json = FILE
       AnchorBound/ = FOLDER
    ===================================================== */

    function isFilePath(pathname) {

        const name = pathname
            .split("/")
            .filter(Boolean)
            .pop() || "";

        return /\.[a-z0-9]{1,12}$/i.test(name);
    }

    /* =====================================================
       DISCOVER IMMEDIATE FOLDERS

       Only returns folders directly inside the
       directory being examined.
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

            // A filename must never become a folder.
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

            // Only immediate folders.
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
       DISCOVER DIRECT JSON FILES

       Only finds JSON files directly inside the
       directory being examined.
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

            // Directory links are not files.
            if (url.pathname.endsWith("/")) continue;

            const relativePath = decodeURIComponent(
                url.pathname.slice(root.pathname.length)
            );

            // Only direct files.
            if (
                !relativePath ||
                relativePath.includes("/")
            ) {
                continue;
            }

            // Only JSON files.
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
       VERIFY JSON FILE

       HEAD verifies that the file exists and that
       the server is not returning an HTML error page.
    ===================================================== */

    async function verifyJSONFile(file) {

        log("");
        log("VERIFYING JSON: " + file.url);

        try {

            const response = await fetch(file.url, {
                method: "HEAD",
                cache: SETTINGS.CACHE
            });

            log("VERIFICATION HTTP STATUS: " + response.status);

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
                    "Server returned HTML instead of a file.";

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

    async function scanJSONDirectory(url, project) {

        project.directoriesChecked++;

        log("");
        log("----------------------------------------");

        log("SCANNING JSON DIRECTORY:");

        log(url);

        try {

            const html = await fetchDirectory(url);

            const candidates = findJSONFiles(html, url);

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

                log("VERIFIED FILE ADDED TO DISCOVERY RESULTS.");
            }

            project.successfulDirectories++;

            log("DIRECTORY SCAN COMPLETED: " + url);

        } catch (error) {

            project.failedDirectories.push({
                url,
                error: error.message
            });

            log("DIRECTORY SCAN FAILED: " + url);

            log("REASON: " + error.message);
        }
    }

    /* =====================================================
       CREATE PROJECT RECORDS
    ===================================================== */

    function createProjectRecords(folders) {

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

        // Scan the project folder itself.
        await scanJSONDirectory(project.url, project);

        log("");
        log("LEVEL 2: IMMEDIATE SUBFOLDERS");

        try {

            const html = await fetchDirectory(project.url);

            const nested = findFolders(html, project.url);

            project.nestedFolders = nested.map(folder => ({
                name: folder.name,
                url: folder.url
            }));

            log(
                "IMMEDIATE SUBFOLDERS FOUND: " +
                nested.length
            );

            for (const folder of nested) {

                log("");
                log("SUBFOLDER: " + folder.name);

                log("SUBFOLDER URL: " + folder.url);

                await scanJSONDirectory(folder.url, project);
            }

        } catch (error) {

            project.failedDirectories.push({
                url: project.url,
                error: error.message
            });

            log(
                "SUBFOLDER DISCOVERY FAILED: " +
                error.message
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

        log("");
        log("========================================");

        log("FINAL DISCOVERY SUMMARY");

        log("========================================");

        log("PROJECTS FOUND: " + discoveredFolders.length);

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

        log("JSON files are verified using HEAD requests.");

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

            return discoveredProjectFiles.slice();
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

        log(
            "JSON RULE: PROJECT FOLDER AND IMMEDIATE SUBFOLDERS."
        );

        try {

            const rootURL = locateProjectFolder();

            log("");
            log("PROJECT ROOT: " + rootURL);

            const rootHTML = await fetchDirectory(rootURL);

            const folders = findFolders(rootHTML, rootURL);

            createProjectRecords(folders);

            log("");
            log(
                "TOTAL PROJECT FOLDERS FOUND: " +
                folders.length
            );

            // Scan every direct project folder.
            for (const project of discoveredFolders) {

                await scanProject(project);
            }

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

       There is deliberately NO public function that
       starts, restarts, or stops discovery.

       Other scripts can only read the results.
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

       THIS IS THE ONLY PLACE DISCOVERY STARTS.

       It executes once when project-loader.js loads.

       The private function is not exported.
       No other script can invoke it.
    ===================================================== */

    discoveryPromise = runDiscovery();

    // Handle the rejection without exposing a restart API.
    discoveryPromise.catch(error => {

        console.error(
            "PROJECT LOADER AUTOMATIC DISCOVERY ERROR:",
            error
        );

    });

    return publicAPI;

})();
