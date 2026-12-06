"use strict";

/* =========================================================
   LOCAL PROJECT LOADER

   SCAN STRUCTURE:
   [three folders above this script]/
       projects/
           Project A/
               Immediate Subfolder/
                   project.json
           Project B/
               Immediate Subfolder/
                   project.json

   Scans only one subfolder level inside each project folder.
   Does not scan deeper folders.
   Does not use GitHub, a folder picker, or remote APIs.

   REQUIREMENT:
   Run through a local HTTP server that exposes directory listings.
   Browsers cannot enumerate folders through file:// URLs.
========================================================= */

window.ProjectLoader = (() => {
    const SETTINGS = Object.freeze({
        FOLDERS_BACK: 3,
        PROJECT_FOLDER: "projects",
        MAX_CONCURRENT_DOWNLOADS: 6,
        CACHE: "no-store",
        DEBUG: true
    });

    let discoveredProjectFiles = [];
    let projectRootURL = null;
    let scanReport = null;

    function getLoaderScriptURL() {
        const current = document.currentScript;

        if (current?.src && current.src.includes("project-loader.js")) {
            return new URL(current.src, document.baseURI);
        }

        const script = Array.from(document.scripts).find(item =>
            item.src && item.src.includes("project-loader.js")
        );

        if (!script) {
            throw new Error("Could not locate project-loader.js.");
        }

        return new URL(script.src, document.baseURI);
    }

    function locateProjectFolder() {
        const scriptURL = getLoaderScriptURL();
        const base = new URL(".", scriptURL);

        for (let i = 0; i < SETTINGS.FOLDERS_BACK; i++) {
            const segments = base.pathname.split("/").filter(Boolean);

            if (segments.length === 0) {
                throw new Error(
                    "Cannot go back " + SETTINGS.FOLDERS_BACK +
                    " folders from project-loader.js."
                );
            }

            segments.pop();
            base.pathname = "/" + segments.join("/") + "/";
        }

        base.pathname += SETTINGS.PROJECT_FOLDER + "/";
        projectRootURL = base;
        return base;
    }

    function normalizeDirectoryURL(url) {
        const result = new URL(url, document.baseURI);
        if (!result.pathname.endsWith("/")) result.pathname += "/";
        return result;
    }

    function isInsideProjectRoot(url) {
        return url.origin === projectRootURL.origin &&
            url.pathname.startsWith(projectRootURL.pathname);
    }

    async function fetchDirectoryListing(directoryURL) {
        const response = await fetch(directoryURL.href, {
            method: "GET",
            cache: SETTINGS.CACHE,
            credentials: "same-origin"
        });

        if (!response.ok) {
            throw new Error(
                "Directory request failed (" + response.status + "): " +
                directoryURL.href
            );
        }

        const contentType = response.headers.get("content-type") || "";
        const body = await response.text();

        if (
            !contentType.includes("text/html") &&
            !contentType.includes("application/xhtml+xml") &&
            !/<a\s+[^>]*href\s*=/i.test(body)
        ) {
            throw new Error(
                "The local server did not provide a directory listing for: " +
                directoryURL.href +
                ". Use a local HTTP server with directory listings enabled."
            );
        }

        return body;
    }

    function extractDirectoryEntries(html, directoryURL) {
        const listing = new DOMParser().parseFromString(html, "text/html");
        const entries = [];
        const seen = new Set();

        listing.querySelectorAll("a[href]").forEach(anchor => {
            const rawHref = anchor.getAttribute("href");
            if (!rawHref) return;

            let target;
            try {
                target = new URL(rawHref, directoryURL);
            } catch {
                return;
            }

            if (
                target.origin !== directoryURL.origin ||
                !isInsideProjectRoot(target) ||
                target.href === directoryURL.href
            ) {
                return;
            }

            const name = decodeURIComponent(
                target.pathname.split("/").filter(Boolean).pop() || ""
            );

            if (!name || name === "." || name === "..") return;

            const isDirectory = target.pathname.endsWith("/");
            const isJSON = /\.json$/i.test(name);

            if (!isDirectory && !isJSON) return;

            if (seen.has(target.href)) return;
            seen.add(target.href);

            entries.push({
                name,
                url: target.href,
                isDirectory,
                isJSON
            });
        });

        return entries;
    }

    async function getDirectoryEntries(directoryURL) {
        const html = await fetchDirectoryListing(directoryURL);
        return extractDirectoryEntries(html, directoryURL);
    }

    async function scanProjectFolder(projectFolderURL, projectFolderName, report) {
        const entries = await getDirectoryEntries(projectFolderURL);
        const immediateSubfolders = entries.filter(entry => entry.isDirectory);

        report.projectFoldersScanned++;

        for (const subfolder of immediateSubfolders) {
            const subfolderURL = normalizeDirectoryURL(subfolder.url);
            report.subfoldersScanned++;

            try {
                const subfolderEntries = await getDirectoryEntries(subfolderURL);
                const jsonFiles = subfolderEntries.filter(entry => entry.isJSON);

                for (const file of jsonFiles) {
                    const fileURL = new URL(file.url);

                    report.jsonFilesFound++;

                    discoveredProjectFiles.push({
                        name: file.name,
                        filename: file.name,
                        path: fileURL.pathname.replace(
                            projectRootURL.pathname,
                            ""
                        ),
                        url: file.url,
                        jsonURL: file.url,
                        projectFolder: projectFolderName,
                        subfolder: subfolder.name,
                        folderURL: subfolderURL.href,
                        projectFolderURL: projectFolderURL.href
                    });
                }
            } catch (error) {
                report.errors.push(
                    subfolderURL.href + " — " + error.message
                );
            }
        }
    }

    async function discoverProjectFiles() {
        discoveredProjectFiles = [];

        const rootURL = locateProjectFolder();

        const report = {
            root: rootURL.href,
            projectFoldersFound: 0,
            projectFoldersScanned: 0,
            subfoldersScanned: 0,
            jsonFilesFound: 0,
            errors: []
        };

        const rootEntries = await getDirectoryEntries(rootURL);
        const projectFolders = rootEntries.filter(entry => entry.isDirectory);

        report.projectFoldersFound = projectFolders.length;

        for (const projectFolder of projectFolders) {
            await scanProjectFolder(
                normalizeDirectoryURL(projectFolder.url),
                projectFolder.name,
                report
            );
        }

        discoveredProjectFiles.sort((a, b) =>
            a.path.localeCompare(b.path, undefined, { sensitivity: "base" })
        );

        scanReport = report;

        if (SETTINGS.DEBUG) {
            console.group("[LOCAL PROJECT SCAN]");
            console.log("Projects folder:", report.root);
            console.log("Project folders found:", report.projectFoldersFound);
            console.log("Project folders scanned:", report.projectFoldersScanned);
            console.log("Immediate subfolders scanned:", report.subfoldersScanned);
            console.log("JSON files found:", report.jsonFilesFound);
            console.table(discoveredProjectFiles);
            if (report.errors.length) console.warn(report.errors);
            console.groupEnd();
        }

        return discoveredProjectFiles.slice();
    }

    async function loadProjectJSON(file) {
        const response = await fetch(file.url, {
            method: "GET",
            cache: SETTINGS.CACHE,
            credentials: "same-origin"
        });

        if (!response.ok) {
            throw new Error(
                "JSON request failed (" + response.status + "): " + file.path
            );
        }

        let data;
        try {
            data = await response.json();
        } catch (error) {
            throw new Error(
                "Invalid JSON in " + file.path + ": " + error.message
            );
        }

        if (!data || typeof data !== "object" || Array.isArray(data)) {
            throw new Error(
                "The JSON root must be a project information object: " +
                file.path
            );
        }

        return data;
    }

    function createProjectRecord(file, data) {
        const name =
            data.projectTitle ||
            data.title ||
            data.projectName ||
            file.projectFolder ||
            file.name;

        let valid = true;
        let validationErrors = [];

        if (
            window.ProjectImport &&
            typeof window.ProjectImport.validateProjectJSON === "function"
        ) {
            try {
                // The supplied importer returns true on success and throws on failure.
                const result = window.ProjectImport.validateProjectJSON(data);

                if (result === false) {
                    valid = false;
                    validationErrors.push("ProjectImport rejected the JSON.");
                } else if (result && typeof result === "object") {
                    valid = result.valid !== false;
                    validationErrors = Array.isArray(result.errors)
                        ? result.errors
                        : [];
                }
            } catch (error) {
                valid = false;
                validationErrors = [error.message];
            }
        }

        return {
            name,
            projectTitle: name,
            projectName: name,
            projectId: data.projectId || null,
            path: file.path,
            url: file.url,
            jsonFile: file.name,
            jsonURL: file.url,
            folderURL: file.folderURL,
            projectFolderURL: file.projectFolderURL,
            projectFolder: file.projectFolder,
            subfolder: file.subfolder,
            valid,
            error: validationErrors.length
                ? validationErrors.join("; ")
                : null,
            validation: {
                valid,
                errors: validationErrors
            },
            data
        };
    }

    function createLoadFailure(file, error) {
        const message = error?.message
            ? error.message
            : String(error || "Unknown loading error");

        return {
            name: file.projectFolder || file.name || "Unknown project",
            projectTitle: file.projectFolder || file.name || "Unknown project",
            path: file.path || file.url || "Unknown path",
            url: file.url || "",
            jsonFile: file.name || "",
            jsonURL: file.url || "",
            projectFolder: file.projectFolder || "",
            subfolder: file.subfolder || "",
            valid: false,
            error: message,
            validation: {
                valid: false,
                errors: [message]
            },
            data: {
                projectLoadError: message,
                sourceFile: file.path || file.url || ""
            }
        };
    }

    async function loadFilesWithConcurrency(files, onProgress = null) {
        const sourceFiles = Array.isArray(files) ? files : [];
        const results = new Array(sourceFiles.length);
        let nextIndex = 0;
        let completed = 0;

        async function worker() {
            while (true) {
                const index = nextIndex++;
                if (index >= sourceFiles.length) return;

                const file = sourceFiles[index];

                try {
                    const data = await loadProjectJSON(file);
                    results[index] = {
                        status: "fulfilled",
                        value: createProjectRecord(file, data)
                    };
                } catch (error) {
                    results[index] = {
                        status: "fulfilled",
                        value: createLoadFailure(file, error)
                    };
                }

                completed++;

                if (typeof onProgress === "function") {
                    onProgress(completed, sourceFiles.length, file);
                }
            }
        }

        const workerCount = Math.min(
            SETTINGS.MAX_CONCURRENT_DOWNLOADS,
            sourceFiles.length
        );

        await Promise.all(
            Array.from({ length: workerCount }, () => worker())
        );

        return results;
    }

    async function loadProjects(onProgress = null) {
        const files = await discoverProjectFiles();
        return loadFilesWithConcurrency(files, onProgress);
    }

    function getDiscoveredProjectFiles() {
        return discoveredProjectFiles.slice();
    }

    function getScanReport() {
        return scanReport ? JSON.parse(JSON.stringify(scanReport)) : null;
    }

    function getSettings() {
        return {
            ...SETTINGS,
            source: "local",
            github: false,
            folderPicker: false,
            recursive: false,
            scanDepth: 2,
            description:
                "Scans projects/<project>/<immediate-subfolder>/*.json locally."
        };
    }

    return Object.freeze({
        locateProjectFolder,
        discoverProjectFiles,
        loadProjectJSON,
        createProjectRecord,
        createLoadFailure,
        loadFilesWithConcurrency,
        loadProjects,
        getDiscoveredProjectFiles,
        getScanReport,
        getSettings
    });
})();
