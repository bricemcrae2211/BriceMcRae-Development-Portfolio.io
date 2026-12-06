
"use strict";

/* =====================================================
   PROJECT JSON FILE LOCATOR

   PURPOSE:
   01. Discover project JSON files from a local directory listing.
   02. Fall back to the GitHub Contents API when the host has no listings.
   03. Update the empty project message.
   04. Return existing JSON file locations.

   EMPTY MESSAGE:
   - Existing JSON files found = HIDE.
   - No existing JSON files = SHOW.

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
        CACHE: "no-store",
        GITHUB_OWNER: "bricemcrae2211",
        GITHUB_REPOSITORY: "BriceMcRae-Development-Portfolio.io",
        GITHUB_BRANCH: "main"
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

    function encodePath(path) {
        return path
            .split("/")
            .map(encodeURIComponent)
            .join("/");
    }

    function getGitHubContentsURL(path) {
        const encodedPath = path
            ? "/" + encodePath(path)
            : "";

        return (
            "https://api.github.com/repos/" +
            SETTINGS.GITHUB_OWNER + "/" +
            SETTINGS.GITHUB_REPOSITORY +
            "/contents" + encodedPath +
            "?ref=" + encodeURIComponent(SETTINGS.GITHUB_BRANCH)
        );
    }

    async function readGitHubContents(path) {
        const response = await fetchURL(
            getGitHubContentsURL(path)
        );
        const entries = await response.json();

        if (!Array.isArray(entries)) {
            throw new Error(
                "GitHub returned an invalid contents listing for " +
                (path || SETTINGS.PROJECT_FOLDER) + "."
            );
        }

        return entries;
    }

    async function discoverGitHubProjectFiles() {
        const entries = await readGitHubContents(
            SETTINGS.PROJECT_FOLDER
        );
        const projectDirectories = entries.filter(
            entry => entry && entry.type === "dir" && entry.path
        );
        const pagesRootURL = new URL("../", projectFolderURL);

        projectsFolderFound = true;
        directoryLinks = projectDirectories.map(entry => ({
            text: entry.name,
            href: entry.path
        }));

        const folderResults = await Promise.all(
            projectDirectories.map(async entry => {
                const folderURL = new URL(
                    encodePath(entry.path) + "/",
                    pagesRootURL
                ).href;

                try {
                    const folderEntries = await readGitHubContents(
                        entry.path
                    );
                    const jsonFiles = folderEntries.filter(
                        file =>
                            file &&
                            file.type === "file" &&
                            file.path &&
                            /\.json$/i.test(file.name || "")
                    );

                    const folderRecord = {
                        name: entry.name,
                        url: folderURL,
                        status: jsonFiles.length
                            ? "VALID JSON FILES FOUND"
                            : "NO EXISTING JSON FILES",
                        error: null,
                        jsonCount: jsonFiles.length,
                        jsonFiles: []
                    };

                    for (const file of jsonFiles) {
                        const url = new URL(
                            encodePath(file.path),
                            pagesRootURL
                        ).href;

                        discoveredProjectFiles.push({
                            url,
                            folder: folderURL,
                            filename: file.name,
                            path: file.path
                        });
                        folderRecord.jsonFiles.push(url);
                    }

                    return folderRecord;
                } catch (error) {
                    console.warn(
                        "[PROJECT LOADER] GitHub project folder could not be read:",
                        entry.path,
                        error
                    );

                    return {
                        name: entry.name,
                        url: folderURL,
                        status: "LINK FAILED",
                        error: error.message,
                        jsonCount: 0,
                        jsonFiles: []
                    };
                }
            })
        );

        discoveredFolders = folderResults;
        return discoveredProjectFiles.slice();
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
            let staticError = null;

            try {
                const rootHTML = await verifyProjectsFolder();
                const rootURL = projectFolderURL.href;
                const listing = extractDirectoryCandidates(
                    rootHTML,
                    rootURL
                );

                directoryLinks = listing.rawLinks;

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

                    const jsonCandidates = extractJSONFiles(
                        result.html,
                        candidate.url
                    );

                    for (const file of jsonCandidates) {
                        const verification = await testJSONFile(file);

                        if (!verification.exists) {
                            continue;
                        }

                        discoveredProjectFiles.push({
                            url: verification.url,
                            folder: candidate.url,
                            filename: verification.filename
                        });
                        folderRecord.jsonFiles.push(verification.url);
                        folderRecord.jsonCount++;
                    }

                    folderRecord.status =
                        folderRecord.jsonCount === 0
                            ? "NO EXISTING JSON FILES"
                            : "VALID JSON FILES FOUND";
                }
            } catch (error) {
                staticError = error;
            }

            if (discoveredProjectFiles.length === 0) {
                discoveredFolders = [];
                directoryLinks = [];

                try {
                    await discoverGitHubProjectFiles();
                } catch (apiError) {
                    if (staticError) {
                        throw new Error(
                            "Static project discovery failed (" +
                            staticError.message +
                            "); GitHub project discovery failed (" +
                            apiError.message + ")."
                        );
                    }

                    throw apiError;
                }
            }

            updateProjectsEmptyMessage(
                discoveredProjectFiles.length > 0
            );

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

                source: "LOCAL SERVER OR GITHUB API",
                githubEnabled: true,

                recursiveScanning: false,

                scanDepth: 1,

                foldersBack: SETTINGS.FOLDERS_BACK,

                projectFolder: SETTINGS.PROJECT_FOLDER

            };

        }

    });

})();
