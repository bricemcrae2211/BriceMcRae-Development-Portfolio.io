"use strict";

(function () {
    const SECTION_SELECTOR = "#videos";
    const STORAGE_KEY = "selectedProjectInformation";
    const RESIZE_MESSAGE = "project-demo-reel-height";
    let sectionObserver = null;

    function normalizeProjectJSONPath(value) {
        if (typeof value !== "string" || !value.trim()) {
            return "";
        }

        let pathname = value.trim().replace(/\\/g, "/");

        try {
            pathname = new URL(pathname, document.baseURI).pathname;
        } catch {
            // Continue with the supplied path when it is not a URL.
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

    function getSelectedProject() {
        try {
            const serialized = window.localStorage.getItem(STORAGE_KEY);
            return serialized ? JSON.parse(serialized) : null;
        } catch (error) {
            console.error(
                "[Project Videos] Selected project could not be read:",
                error
            );
            return null;
        }
    }

    function showStatus(section, message) {
        let status = section.querySelector(".project-demo-reel-status");

        if (!status) {
            status = document.createElement("p");
            status.className = "project-demo-reel-status";
            status.setAttribute("role", "status");
            status.setAttribute("aria-live", "polite");
            section.appendChild(status);
        }

        status.textContent = message;
    }

    function injectStyles() {
        if (document.getElementById("project-demo-reel-frame-styles")) {
            return;
        }

        const style = document.createElement("style");
        style.id = "project-demo-reel-frame-styles";
        style.textContent = `
            #videos {
                width: 100%;
                min-width: 0;
            }

            #videos .project-demo-reel-frame {
                display: block;
                width: 100%;
                min-width: 0;
                height: 640px;
                border: 0;
                background: #101010;
            }

            #videos .project-demo-reel-status {
                color: #cccccc;
                overflow-wrap: anywhere;
            }
        `;

        document.head.appendChild(style);
    }

    function createDemoReelFrame(section, record) {
        if (section.dataset.demoReelLoaded === "true") {
            return true;
        }

        const project = record?.project;
        const projectID =
            project?.projectId ||
            project?.id ||
            record?.projectMetadata?.id;

        if (!projectID) {
            showStatus(
                section,
                "Project videos are unavailable because the project ID is missing."
            );
            return false;
        }

        const projectJSONPath = normalizeProjectJSONPath(
            record.jsonFile?.path ||
            record.projectInformation?.jsonPath ||
            record.jsonPath
        );

        if (!projectJSONPath) {
            showStatus(
                section,
                "Project videos are unavailable because the project JSON path is missing."
            );
            return false;
        }

        injectStyles();

        const status = document.createElement("p");
        status.className = "project-demo-reel-status";
        status.setAttribute("role", "status");
        status.textContent = "Loading project videos...";

        const frame = document.createElement("iframe");
        frame.className = "project-demo-reel-frame";
        frame.title = "Project videos";
        frame.loading = "lazy";

        function fitFrameToContent() {
            const content = frame.contentDocument?.querySelector(
                ".demo-reel-page"
            );

            if (!content) {
                return;
            }

            const contentHeight = Math.ceil(content.scrollHeight);

            if (!Number.isFinite(contentHeight) || contentHeight <= 0) {
                return;
            }

            const height = Math.min(12000, contentHeight);
            if (Math.abs(frame.getBoundingClientRect().height - height) > 1) {
                frame.style.height = `${height}px`;
            }
        }

        const demoReelURL = new URL(
            "../../../MainPortfolioWebsitePage/Htmls/demo/demo-reel.html",
            document.baseURI
        );

        demoReelURL.searchParams.set("projectId", projectID);
        demoReelURL.searchParams.set("projectPath", projectJSONPath);
        demoReelURL.searchParams.set("embed", "project-videos");

        frame.src = demoReelURL.href;

        frame.addEventListener("load", function () {
            status.hidden = true;
            fitFrameToContent();
        });

        frame.addEventListener("error", function () {
            status.hidden = false;
            status.textContent = "The project video player could not be loaded.";
        });

        window.addEventListener("message", function (event) {
            if (
                event.origin !== window.location.origin ||
                event.source !== frame.contentWindow ||
                event.data?.type !== RESIZE_MESSAGE
            ) {
                return;
            }

            const requestedHeight = Number(event.data.height);

            if (!Number.isFinite(requestedHeight) || requestedHeight <= 0) {
                return;
            }

            frame.style.height =
                Math.min(12000, Math.ceil(requestedHeight)) +
                "px";
        });

        window.addEventListener("resize", fitFrameToContent);

        if (typeof ResizeObserver !== "undefined") {
            const frameResizeObserver = new ResizeObserver(
                fitFrameToContent
            );
            frameResizeObserver.observe(frame);
        }

        section.dataset.demoReelLoaded = "true";
        section.append(status, frame);

        return true;
    }

    function initialize() {
        const section = document.querySelector(SECTION_SELECTOR);

        if (!section) {
            return false;
        }

        return createDemoReelFrame(
            section,
            getSelectedProject()
        );
    }

    function start() {
        const projectReady =
            window.ProjectIDLoadPromise || Promise.resolve();

        projectReady.then(function () {
            if (initialize()) {
                return;
            }

            if (sectionObserver) {
                return;
            }

            sectionObserver = new MutationObserver(function () {
                if (initialize()) {
                    sectionObserver.disconnect();
                    sectionObserver = null;
                }
            });

            sectionObserver.observe(document.documentElement, {
                childList: true,
                subtree: true
            });
        }).catch(function (error) {
            const section = document.querySelector(SECTION_SELECTOR);

            if (section) {
                showStatus(
                    section,
                    "Project videos could not be prepared: " + error.message
                );
            }

            console.error("[Project Videos] Setup failed:", error);
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", start, { once: true });
    } else {
        start();
    }
})();
