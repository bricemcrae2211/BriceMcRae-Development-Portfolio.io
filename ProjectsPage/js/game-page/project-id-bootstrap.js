"use strict";

(function () {
    const STORAGE_KEY = "selectedProjectInformation";
    const GITHUB_OWNER = "bricemcrae2211";
    const GITHUB_REPOSITORY = "BriceMcRae-Development-Portfolio.io";
    const GITHUB_BRANCH = "main";

    const parameters = new URLSearchParams(window.location.search);
    const requestedProjectID = (parameters.get("projectId") || "").trim();
    const requestedProjectPath =
        normalizeProjectPath(parameters.get("projectPath") || "");

    window.ProjectIDLoadPromise = Promise.resolve();

    if (!requestedProjectID) {
        return;
    }

    if (getCachedProject()) {
        return;
    }

    document.documentElement.style.visibility = "hidden";
    window.ProjectIDLoadPromise = loadProjectInformation();

    function normalizeProjectPath(value) {
        if (typeof value !== "string" || !value.trim()) {
            return "";
        }

        let pathname = value.trim().replace(/\\/g, "/");

        try {
            pathname = new URL(pathname, document.baseURI).pathname;
        } catch {
            // Continue with the normalized path when it is not a URL.
        }

        const segments = pathname.split("/").filter(Boolean);
        const projectsIndex = segments
            .map(segment => segment.toLowerCase())
            .lastIndexOf("projects");

        if (projectsIndex < 0) {
            return "";
        }

        return segments
            .slice(projectsIndex)
            .map(segment => {
                try {
                    return decodeURIComponent(segment);
                } catch {
                    return segment;
                }
            })
            .join("/");
    }

    function getProjectID(project) {
        return String(
            project?.projectId ||
            project?.id ||
            ""
        ).trim();
    }

    function getCachedProject() {
        try {
            const serialized = window.localStorage.getItem(STORAGE_KEY);
            const record = serialized ? JSON.parse(serialized) : null;

            return Boolean(
                record &&
                record.project &&
                getProjectID(record.project) === requestedProjectID &&
                (
                    !requestedProjectPath ||
                    normalizeProjectPath(record.jsonFile?.path) ===
                        requestedProjectPath
                )
            );
        } catch (error) {
            console.warn(
                "[Project ID Loader] Cached project could not be read:",
                error
            );
            return false;
        }
    }

    function loadProjectLoader() {
        if (window.ProjectLoader) {
            return Promise.resolve(window.ProjectLoader);
        }

        return new Promise(function (resolve, reject) {
            const script = document.createElement("script");
            script.src = new URL(
                "../../../MainPortfolioWebsitePage/js/projects/project-loader.js",
                document.baseURI
            ).href;

            script.onload = function () {
                if (!window.ProjectLoader) {
                    reject(new Error("ProjectLoader did not initialize."));
                    return;
                }
                resolve(window.ProjectLoader);
            };

            script.onerror = function () {
                reject(new Error("The project file locator could not be loaded."));
            };

            document.head.appendChild(script);
        });
    }

    async function discoverProjectFiles() {
        try {
            const loader = await loadProjectLoader();
            await loader.discoverProjectFiles();
            const files = loader.getDiscoveredProjectFiles();

            if (files.length > 0) {
                return files;
            }
        } catch (error) {
            console.warn(
                "[Project ID Loader] Static project discovery failed; trying GitHub:",
                error
            );
        }

        return discoverGitHubProjectFiles();
    }

    async function discoverGitHubProjectFiles() {
        const url =
            "https://api.github.com/repos/" +
            GITHUB_OWNER + "/" +
            GITHUB_REPOSITORY +
            "/contents/projects?ref=" +
            encodeURIComponent(GITHUB_BRANCH);

        const response = await fetch(url, {
            headers: {
                "Accept": "application/vnd.github+json"
            },
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error(
                "GitHub project listing failed (HTTP " +
                response.status +
                ")."
            );
        }

        const entries = await response.json();

        if (!Array.isArray(entries)) {
            throw new Error("GitHub returned an invalid project folder listing.");
        }

        return entries
            .filter(entry => entry && entry.type === "dir")
            .map(entry => {
                const path = entry.path + "/project.json";
                const encodedPath = path
                    .split("/")
                    .map(encodeURIComponent)
                    .join("/");

                return {
                    filename: "project.json",
                    path: path,
                    url:
                        "https://raw.githubusercontent.com/" +
                        GITHUB_OWNER + "/" +
                        GITHUB_REPOSITORY + "/" +
                        GITHUB_BRANCH + "/" +
                        encodedPath
                };
            });
    }

    async function readProjectFile(file) {
        const fileURL = file.url ||
            (file.path
                ? new URL(file.path, document.baseURI).href
                : "");

        if (!fileURL) {
            throw new Error("A project JSON file has no readable URL.");
        }

        const response = await fetch(fileURL, {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error(
                "Project JSON could not be read (HTTP " +
                response.status +
                ")."
            );
        }

        const project = await response.json();
        const projectPath = normalizeProjectPath(
            file.path ||
            decodeURIComponent(
                new URL(fileURL).pathname
            )
        );

        return {
            project: project,
            path: projectPath,
            url: fileURL,
            filename: file.filename || "project.json"
        };
    }

    async function findProject() {
        let files = await discoverProjectFiles();

        if (requestedProjectPath) {
            files = files.filter(file =>
                normalizeProjectPath(file.path || file.url) ===
                requestedProjectPath
            );
        }

        const results = await Promise.all(
            files.map(async file => {
                try {
                    return await readProjectFile(file);
                } catch (error) {
                    console.warn(
                        "[Project ID Loader] Could not read a project JSON file:",
                        file.url || file.path,
                        error
                    );
                    return null;
                }
            })
        );

        const matches = results.filter(result =>
            result &&
            getProjectID(result.project) === requestedProjectID
        );

        if (matches.length === 0) {
            throw new Error(
                "No project was found with ID " + requestedProjectID + "."
            );
        }

        if (matches.length > 1) {
            throw new Error(
                "More than one project uses ID " +
                requestedProjectID +
                ". Include its projectPath in the URL or give each project a unique ID."
            );
        }

        return matches[0];
    }

    async function loadProjectInformation() {
        try {
            const match = await findProject();
            const title =
                match.project.projectTitle ||
                match.project.title ||
                match.project.name ||
                null;

            const record = {
                version: "5.2",
                project: match.project,
                projectMetadata: {
                    title: title,
                    id: requestedProjectID
                },
                projectSlug: requestedProjectID,
                jsonFile: {
                    name: match.filename,
                    path: match.path,
                    url: match.url
                },
                selectedAt: new Date().toISOString(),
                pageInformation: {
                    sourcePage: window.location.href,
                    sourceOrigin: window.location.origin,
                    destinationPage: window.location.href
                }
            };

            window.localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(record)
            );

            if (!getCachedProject()) {
                throw new Error(
                    "The project information could not be verified in local storage."
                );
            }

            window.location.replace(window.location.href);
        } catch (error) {
            showError(error);
        }
    }

    function showError(error) {
        document.documentElement.style.visibility = "";

        const renderError = function () {
            const panel = document.createElement("section");
            panel.setAttribute("role", "alert");
            panel.style.cssText =
                "position:fixed;inset:0;z-index:2147483647;" +
                "display:grid;place-content:center;padding:2rem;" +
                "background:#10131a;color:#fff;font:16px Arial,sans-serif;" +
                "text-align:center";

            const heading = document.createElement("h1");
            heading.textContent = "Project information could not be loaded";

            const message = document.createElement("p");
            message.textContent = error.message;

            panel.append(heading, message);
            document.body.appendChild(panel);
        };

        if (document.body) {
            renderError();
        } else {
            document.addEventListener("DOMContentLoaded", renderError, {
                once: true
            });
        }

        console.error("[Project ID Loader]", error);
    }
})();
