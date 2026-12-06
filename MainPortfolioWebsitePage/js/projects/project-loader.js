
"use strict";

/* =====================================================
   PROJECT JSON FILE LOCATOR

   PURPOSE:
   01. Locate this script.
   02. Go back EXACTLY 3 folders.
   03. Enter projects/.
   04. Verify the projects directory.
   05. Read its directory listing.
   06. Identify direct project folder links.
   07. Test each folder URL.
   08. Find JSON files directly inside each project.
   09. Verify that each JSON file exists.
   10. Remove nonexistent JSON files.
   11. Update the empty project message.
   12. Return only existing JSON file locations.

   EMPTY MESSAGE:
   - Existing JSON files found = HIDE.
   - No existing JSON files = SHOW.

   NO GITHUB.
   NO JSON READING.
   NO JSON PARSING.
   NO RECURSIVE SCANNING.
   NO DEBUG CODE.
===================================================== */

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
       STATE
    ===================================================== */

    let projectFolderURL = null;

    let discoveredFolders = [];

    let discoveredProjectFiles = [];

    let directoryLinks = [];

    let isScanning = false;

    let projectsFolderFound = false;

    /* =====================================================
       EMPTY MESSAGE CONTROL
    ===================================================== */

    function updateProjectsEmptyMessage(hasJSONFiles) {

        const projectsEmpty =
            document.getElementById("projectsEmpty");

        if (!projectsEmpty) return;

        projectsEmpty.hidden = hasJSONFiles;

    }

    /* =====================================================
       LOCATE THIS SCRIPT
    ===================================================== */

    function getLoaderScriptURL() {

        const script = Array.from(document.scripts).find(
            element => {

                if (!element.src) return false;

                try {

                    return new URL(
                        element.src,
                        document.baseURI
                    ).pathname.endsWith("/project-loader.js");

                } catch {

                    return false;

                }

            }
        );

        if (!script) {

            throw new Error(
                "Could not locate project-loader.js."
            );

        }

        return new URL(script.src, document.baseURI);

    }

    /* =====================================================
       LOCATE PROJECTS FOLDER

       EXACTLY 3 FOLDERS BACK.
    ===================================================== */

    function locateProjectFolder() {

        const scriptURL = getLoaderScriptURL();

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
       FETCH URL
    ===================================================== */

    async function fetchURL(url) {

        const response = await fetch(url, {

            method: "GET",

            cache: SETTINGS.CACHE,

            redirect: "follow"

        });

        if (!response.ok) {

            throw new Error(
                "HTTP " + response.status + ": " + url
            );

        }

        return response;

    }

    /* =====================================================
       PARSE HTML
    ===================================================== */

    function parseHTML(html) {

        return new DOMParser().parseFromString(
            html,
            "text/html"
        );

    }

    /* =====================================================
       GET DIRECT CHILD LINK
    ===================================================== */

    function getDirectChildLink(href, directoryURL) {

        if (!href) return null;

        let url;

        try {

            url = new URL(href, directoryURL);

        } catch {

            return null;

        }

        const root = new URL(directoryURL);

        if (url.origin !== root.origin) return null;

        if (url.search || url.hash) return null;

        if (!url.pathname.startsWith(root.pathname)) {
            return null;
        }

        const relativePath = decodeURIComponent(
            url.pathname.slice(root.pathname.length)
        );

        const cleanPath = relativePath.replace(/\/+$/, "");

        if (!cleanPath) return null;

        if (cleanPath.includes("/")) return null;

        if (cleanPath === "." || cleanPath === "..") {
            return null;
        }

        return {

            name: cleanPath,

            url: url,

            originalURL: url.href,

            isDirectory: url.pathname.endsWith("/"),

            looksLikeFile: /\.[a-z0-9]{1,10}$/i.test(cleanPath)

        };

    }

    /* =====================================================
       DISCOVER DIRECTORY LINKS
    ===================================================== */

    function extractDirectoryCandidates(html, directoryURL) {

        const documentHTML = parseHTML(html);

        const links = documentHTML.querySelectorAll("a[href]");

        const candidates = new Map();

        const rawLinks = [];

        for (const link of links) {

            const href = link.getAttribute("href");

            const text = link.textContent.trim();

            if (!href) continue;

            rawLinks.push({

                text: text,

                href: href

            });

            const child = getDirectChildLink(
                href,
                directoryURL
            );

            if (!child) continue;

            if (child.looksLikeFile) continue;

            const folderURL = new URL(
                child.name + "/",
                directoryURL
            );

            candidates.set(folderURL.href, {

                name: child.name,

                url: folderURL.href

            });

        }

        return {

            rawLinks,

            candidates: Array.from(candidates.values())

        };

    }

    /* =====================================================
       VERIFY PROJECTS FOLDER
    ===================================================== */

    async function verifyProjectsFolder() {

        const rootURL = locateProjectFolder();

        const response = await fetchURL(rootURL);

        const contentType =
            response.headers.get("content-type") || "";

        if (
            !contentType.includes("text/html") &&
            !contentType.includes("application/xhtml+xml")
        ) {

            throw new Error(
                "Projects URL did not return HTML: " + rootURL
            );

        }

        projectsFolderFound = true;

        return await response.text();

    }

    /* =====================================================
       TEST PROJECT FOLDER LINK
    ===================================================== */

    async function testProjectFolder(folder) {

        try {

            const response = await fetchURL(folder.url);

            const contentType =
                response.headers.get("content-type") || "";

            const html = await response.text();

            return {

                found: true,

                name: folder.name,

                url: folder.url,

                contentType,

                html

            };

        } catch (error) {

            return {

                found: false,

                name: folder.name,

                url: folder.url,

                error: error.message,

                html: ""

            };

        }

    }

    /* =====================================================
       EXTRACT JSON FILES

       Only direct JSON files inside a project folder.
    ===================================================== */

    function extractJSONFiles(html, folderURL) {

        const parsedHTML = parseHTML(html);

        const links = parsedHTML.querySelectorAll("a[href]");

        const files = new Map();

        for (const link of links) {

            const href = link.getAttribute("href");

            if (!href) continue;

            let url;

            try {

                url = new URL(href, folderURL);

            } catch {

                continue;

            }

            const root = new URL(folderURL);

            if (url.origin !== root.origin) continue;

            if (url.search || url.hash) continue;

            if (!url.pathname.startsWith(root.pathname)) {
                continue;
            }

            if (url.pathname.endsWith("/")) continue;

            const relativePath = decodeURIComponent(
                url.pathname.slice(root.pathname.length)
            );

            if (!relativePath) continue;

            if (relativePath.includes("/")) continue;

            if (!/\.json$/i.test(relativePath)) continue;

            files.set(url.href, {

                url: url.href,

                filename: relativePath

            });

        }

        return Array.from(files.values());

    }

    /* =====================================================
       TEST JSON FILE EXISTS

       Does not read or parse JSON contents.
    ===================================================== */

    async function testJSONFile(file) {

        try {

            const response = await fetchURL(file.url);

            const contentType =
                response.headers.get("content-type") || "";

            if (
                contentType.includes("text/html") ||
                contentType.includes("application/xhtml+xml")
            ) {

                if (response.body) {
                    await response.body.cancel();
                }

                return {

                    exists: false,

                    url: file.url,

                    filename: file.filename,

                    error: "HTML response instead of JSON."

                };

            }

            if (response.body) {
                await response.body.cancel();
            }

            return {

                exists: true,

                url: file.url,

                filename: file.filename,

                contentType

            };

        } catch (error) {

            return {

                exists: false,

                url: file.url,

                filename: file.filename,

                error: error.message

            };

        }

    }

    /* =====================================================
       DISCOVER PROJECTS
    ===================================================== */

    async function discoverProjectFiles() {

        if (isScanning) {

            throw new Error(
                "Project discovery is already running."
            );

        }

        isScanning = true;

        projectsFolderFound = false;

        discoveredFolders = [];

        discoveredProjectFiles = [];

        directoryLinks = [];

        updateProjectsEmptyMessage(true);

        try {

            /* =============================================
               1. FIND PROJECTS FOLDER
            ============================================= */

            const rootHTML = await verifyProjectsFolder();

            const rootURL = projectFolderURL.href;

            /* =============================================
               2. EXTRACT DIRECTORY LINKS
            ============================================= */

            const listing = extractDirectoryCandidates(
                rootHTML,
                rootURL
            );

            directoryLinks = listing.rawLinks;

            /* =============================================
               3. TEST EVERY CANDIDATE FOLDER
            ============================================= */

            for (const candidate of listing.candidates) {

                const result = await testProjectFolder(candidate);

                if (!result.found) {

                    discoveredFolders.push({

                        name: candidate.name,

                        url: candidate.url,

                        status: "LINK FAILED",

                        error: result.error,

                        jsonCount: 0,

                        jsonFiles: []

                    });

                    continue;

                }

                const folderRecord = {

                    name: candidate.name,

                    url: candidate.url,

                    status: "YES - FOUND",

                    error: null,

                    jsonCount: 0,

                    jsonFiles: []

                };

                discoveredFolders.push(folderRecord);

                /* =========================================
                   4. FIND JSON FILE CANDIDATES
                ========================================= */

                const jsonCandidates = extractJSONFiles(
                    result.html,
                    candidate.url
                );

                /* =========================================
                   5. TEST EVERY JSON FILE
                ========================================= */

                for (const file of jsonCandidates) {

                    const verification = await testJSONFile(file);

                    if (!verification.exists) {
                        continue;
                    }

                    const projectFile = {

                        url: verification.url,

                        folder: candidate.url,

                        filename: verification.filename

                    };

                    discoveredProjectFiles.push(projectFile);

                    folderRecord.jsonFiles.push(
                        verification.url
                    );

                    folderRecord.jsonCount++;

                }

                /* =========================================
                   6. UPDATE PROJECT FOLDER STATUS
                ========================================= */

                folderRecord.status =
                    folderRecord.jsonCount === 0
                        ? "NO EXISTING JSON FILES"
                        : "VALID JSON FILES FOUND";

            }

            /* =============================================
               7. UPDATE EMPTY PROJECT MESSAGE
            ============================================= */

            updateProjectsEmptyMessage(
                discoveredProjectFiles.length > 0
            );

            /* =============================================
               8. RETURN ONLY EXISTING JSON FILES
            ============================================= */

            return discoveredProjectFiles.slice();

        } catch (error) {

            updateProjectsEmptyMessage(
                discoveredProjectFiles.length > 0
            );

            throw error;

        } finally {

            isScanning = false;

        }

    }

    /* =====================================================
       PUBLIC API
    ===================================================== */

    return Object.freeze({

        locateProjectFolder,

        verifyProjectsFolder,

        discoverProjectFiles,

        getDiscoveredFolders() {

            return discoveredFolders.map(folder => ({

                ...folder,

                jsonFiles: folder.jsonFiles.slice()

            }));

        },

        getDiscoveredProjectFiles() {

            return discoveredProjectFiles.slice();

        },

        getDirectoryLinks() {

            return directoryLinks.slice();

        },

        getProjectsFolderFound() {

            return projectsFolderFound;

        },

        getProjectFolderURL() {

            return projectFolderURL
                ? projectFolderURL.href
                : locateProjectFolder();

        },

        getSettings() {

            return {

                source: "LOCAL SERVER",

                githubEnabled: false,

                recursiveScanning: false,

                scanDepth: 1,

                foldersBack: SETTINGS.FOLDERS_BACK,

                projectFolder: SETTINGS.PROJECT_FOLDER

            };

        }

    });

})();
