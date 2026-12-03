"use strict";

(() => {
    const loaderScript = document.currentScript;

    if (!loaderScript || !loaderScript.src) {
        throw new Error("Could not determine the Add Project layout loader URL.");
    }

    const sectionsBaseURL = new URL("/01-Html's/Htmls/add-project/", loaderScript.src);

    const SECTION_FILES = [
        "sections/01-project-description.html",
        "sections/02-project-images.html",
        "sections/03-about-project.html",
        "sections/04-project-information.html",
        "sections/05-story-world.html",
        "sections/06-gameplay.html",
        "sections/07-project-features.html",
        "sections/08-technical-overview.html",
        "sections/09-development-challenges.html",
        "sections/10-development-information.html",
        "sections/11-contributions-team.html",
        "sections/12-development-tools-learning.html",
        "sections/13-future-development.html",
        "sections/14-system-requirements.html",
        "sections/15-external-links-downloads.html",
        "sections/16-credits-additional-information.html",
        "sections/17-project-downloads.html",
        "sections/18-project-video.html",
        "sections/19-colection widow.html"
    ];

    let loadPromise = null;
    let loadStatus = null;

    function setActionButtonsEnabled(enabled) {
        ["importButton", "exportButton", "saveProjectButton"].forEach(id => {
            const button = document.getElementById(id);

            if (button) {
                button.disabled = !enabled;
            }
        });
    }

    function rewriteStylesheetPaths(fragment, sectionURL) {
        fragment.querySelectorAll('link[rel="stylesheet"][href]').forEach(link => {
            const href = link.getAttribute("href").trim();

            if (
                !href ||
                href.startsWith("/") ||
                /^[a-z][a-z\d+.-]*:/i.test(href) ||
                href.startsWith("#")
            ) {
                return;
            }

            const sectionRelativePath = href.startsWith("css/")
                ? href
                : `css/${href}`;

            link.href = new URL(sectionRelativePath, sectionURL).href;
        });
    }

    async function fetchSection(sectionFile) {
        const sectionURL = new URL(sectionFile, sectionsBaseURL);
        const response = await fetch(sectionURL);

        if (!response.ok) {
            throw new Error(
                `Could not load ${sectionFile} (HTTP ${response.status}).`
            );
        }

        const template = document.createElement("template");
        template.innerHTML = (await response.text()).trim();

        if (!template.content.querySelector("section")) {
            throw new Error(`${sectionFile} does not contain a section element.`);
        }

        rewriteStylesheetPaths(template.content, sectionURL);

        return template.content;
    }

    function activateInlineScripts(container) {
        container.querySelectorAll("script").forEach(currentScript => {
            if (currentScript.src) return;

            const script = document.createElement("script");

            Array.from(currentScript.attributes).forEach(attribute => {
                script.setAttribute(attribute.name, attribute.value);
            });

            script.textContent = currentScript.textContent;
            currentScript.replaceWith(script);
        });
    }

    function showSectionError(container, sectionFile, error) {
        const message = document.createElement("div");
        message.className = "section-error";
        message.textContent =
            `Could not load ${sectionFile}: ${error.message}`;
        container.appendChild(message);
    }

    function loadAllSections() {
        if (loadPromise) return loadPromise;

        loadPromise = (async () => {
            const container = document.getElementById("projectSections");

            if (!container) {
                throw new Error("Project sections container was not found.");
            }

            const loading = document.createElement("div");
            loading.className = "section-loading";
            loading.textContent = "Loading all project sections...";
            container.replaceChildren(loading);
            container.setAttribute("aria-busy", "true");
            setActionButtonsEnabled(false);

            const sections = await Promise.all(
                SECTION_FILES.map(async file => {
                    try {
                        return { file, fragment: await fetchSection(file) };
                    } catch (error) {
                        return { file, error };
                    }
                })
            );

            container.replaceChildren();

            sections.forEach(section => {
                if (section.fragment) {
                    container.appendChild(section.fragment);
                } else {
                    showSectionError(container, section.file, section.error);
                    console.error("[ADD PROJECT] Section failed to load:", section.error);
                }
            });

            activateInlineScripts(container);

            const failures = sections
                .filter(section => section.error)
                .map(section => ({
                    file: section.file,
                    message: section.error.message
                }));

            loadStatus = {
                total: SECTION_FILES.length,
                successful: SECTION_FILES.length - failures.length,
                failed: failures.length,
                failures
            };

            setActionButtonsEnabled(loadStatus.failed === 0);
            container.setAttribute("aria-busy", "false");
            document.documentElement.dataset.projectLayoutLoaded = "true";
            document.dispatchEvent(new CustomEvent("projectLayoutLoaded", {
                detail: loadStatus
            }));

            console.info(
                `[ADD PROJECT] Loaded ${loadStatus.successful}/${loadStatus.total} sections.`
            );

            return loadStatus;
        })();

        return loadPromise;
    }

    function waitUntilLoaded() {
        return loadAllSections();
    }

    window.AddProjectLayoutLoader = Object.freeze({
        loadAllSections,
        waitUntilLoaded,
        getStatus: () => loadStatus,
        sectionFiles: SECTION_FILES.slice()
    });

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", loadAllSections, { once: true });
    } else {
        loadAllSections();
    }
})();