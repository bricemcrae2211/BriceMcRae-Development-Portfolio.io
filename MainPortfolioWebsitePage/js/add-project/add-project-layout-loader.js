
"use strict";

(() => {

    /* =====================================================
       01. SECTION DIRECTORY
    ===================================================== */

    /*
     * Resolve from this JavaScript file.
     *
     * Expected structure:
     *
     * Htmls/
     * ├── add-project/
     * │   ├── add-project.html
     * │   └── sections/
     * │       ├── 01-project-description.html
     * │       └── ...
     *
     * └── js/
     *     └── add-project/
     *         └── add-project-layout-loader.js
     *
     * This works regardless of which top-level HTML
     * page loads this JavaScript file.
     */

    const SCRIPT_URL = document.currentScript.src;

const sectionsBaseURL = new URL(
    "../../Htmls/add-project/sections/",
    SCRIPT_URL
);


    /* =====================================================
       02. SECTION FILES
    ===================================================== */

    const SECTION_FILES = [
        "01-project-description.html",
        "02-project-images.html",
        "03-about-project.html",
        "04-project-information.html",
        "05-story-world.html",
        "06-gameplay.html",
        "07-project-features.html",
        "08-technical-overview.html",
        "09-development-challenges.html",
        "10-development-information.html",
        "11-contributions-team.html",
        "12-development-tools-learning.html",
        "13-future-development.html",
        "14-system-requirements.html",
        "15-external-links-downloads.html",
        "16-credits-additional-information.html",
        "17-project-downloads.html",
        "18-project-video.html",
        "19-colection widow.html"
    ];


    /* =====================================================
       03. LOADER STATE
    ===================================================== */

    let loadPromise = null;
    let loadStatus = null;


    /* =====================================================
       04. ACTION BUTTON CONTROL
    ===================================================== */

    function setActionButtonsEnabled(enabled) {

        [
            "importButton",
            "exportButton",
            "saveProjectButton"
        ].forEach(id => {

            const button = document.getElementById(id);

            if (button) {
                button.disabled = !enabled;
            }

        });

    }


    /* =====================================================
       05. STYLESHEET PATH REWRITING
    ===================================================== */

    function rewriteStylesheetPaths(fragment, sectionURL) {

        fragment
            .querySelectorAll('link[rel="stylesheet"][href]')
            .forEach(link => {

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

                link.href = new URL(
                    sectionRelativePath,
                    sectionURL
                ).href;

            });

    }


    /* =====================================================
       06. FETCH INDIVIDUAL SECTION
    ===================================================== */

    async function fetchSection(sectionFile) {

        const sectionURL = new URL(
            sectionFile,
            sectionsBaseURL
        );

        const response = await fetch(sectionURL);

        if (!response.ok) {

            throw new Error(
                `Could not load ${sectionFile} ` +
                `(HTTP ${response.status}). URL: ${sectionURL.href}`
            );

        }

        const template = document.createElement("template");

        template.innerHTML = (
            await response.text()
        ).trim();

        if (!template.content.querySelector("section")) {

            throw new Error(
                `${sectionFile} does not contain a section element.`
            );

        }

        rewriteStylesheetPaths(
            template.content,
            sectionURL
        );

        return template.content;

    }


    /* =====================================================
       07. ACTIVATE INLINE SCRIPTS
    ===================================================== */

    function activateInlineScripts(container) {

        container.querySelectorAll("script").forEach(currentScript => {

            if (currentScript.src) {
                return;
            }

            const script = document.createElement("script");

            Array.from(currentScript.attributes).forEach(attribute => {

                script.setAttribute(
                    attribute.name,
                    attribute.value
                );

            });

            script.textContent = currentScript.textContent;

            currentScript.replaceWith(script);

        });

    }


    /* =====================================================
       08. DISPLAY SECTION ERRORS
    ===================================================== */

    function showSectionError(container, sectionFile, error) {

        const message = document.createElement("div");

        message.className = "section-error";

        message.textContent =
            `Could not load ${sectionFile}: ${error.message}`;

        container.appendChild(message);

    }


    /* =====================================================
       09. LOAD ALL PROJECT SECTIONS
    ===================================================== */

    function loadAllSections() {

        if (loadPromise) {
            return loadPromise;
        }

        loadPromise = (async () => {

            const container = document.getElementById(
                "projectSections"
            );

            if (!container) {

                throw new Error(
                    "Project sections container was not found."
                );

            }

            const loading = document.createElement("div");

            loading.className = "section-loading";

            loading.textContent =
                "Loading all project sections...";

            container.replaceChildren(loading);

            container.setAttribute("aria-busy", "true");

            setActionButtonsEnabled(false);


            /* ---------------------------------------------
               DEBUG INFORMATION
            --------------------------------------------- */

            console.info(
                "[ADD PROJECT] Current HTML:",
                document.baseURI
            );

            console.info(
                "[ADD PROJECT] Loader JavaScript:",
                SCRIPT_URL
            );

            console.info(
                "[ADD PROJECT] Sections directory:",
                sectionsBaseURL.href
            );


            /* ---------------------------------------------
               FETCH ALL SECTIONS
            --------------------------------------------- */

            const sections = await Promise.all(

                SECTION_FILES.map(async file => {

                    try {

                        return {
                            file,
                            fragment: await fetchSection(file),
                            error: null
                        };

                    } catch (error) {

                        return {
                            file,
                            fragment: null,
                            error
                        };

                    }

                })

            );


            /* ---------------------------------------------
               INSERT SECTIONS IN ORDER
            --------------------------------------------- */

            container.replaceChildren();

            sections.forEach(section => {

                if (section.fragment) {

                    container.appendChild(section.fragment);

                } else {

                    showSectionError(
                        container,
                        section.file,
                        section.error
                    );

                    console.error(
                        "[ADD PROJECT] Section failed:",
                        section.file,
                        section.error
                    );

                }

            });


            /* ---------------------------------------------
               ACTIVATE INLINE SCRIPTS
            --------------------------------------------- */

            activateInlineScripts(container);


            /* ---------------------------------------------
               GENERATE LOAD REPORT
            --------------------------------------------- */

            const failures = sections
                .filter(section => section.error)
                .map(section => ({
                    file: section.file,
                    message: section.error.message
                }));

            loadStatus = {

                total: SECTION_FILES.length,

                successful:
                    SECTION_FILES.length - failures.length,

                failed: failures.length,

                failures

            };


            /* ---------------------------------------------
               UPDATE BUTTONS
            --------------------------------------------- */

            setActionButtonsEnabled(
                loadStatus.failed === 0
            );


            /* ---------------------------------------------
               UPDATE LOADING STATE
            --------------------------------------------- */

            container.setAttribute("aria-busy", "false");

            document.documentElement.dataset.projectLayoutLoaded =
                "true";


            /* ---------------------------------------------
               DISPATCH COMPLETION EVENT
            --------------------------------------------- */

            document.dispatchEvent(

                new CustomEvent("projectLayoutLoaded", {

                    detail: loadStatus

                })

            );


            /* ---------------------------------------------
               DEBUG REPORT
            --------------------------------------------- */

            console.info(
                `[ADD PROJECT] Loaded ${loadStatus.successful}/${loadStatus.total} sections.`
            );

            if (loadStatus.failed > 0) {

                console.error(
                    "[ADD PROJECT] Failed sections:",
                    failures
                );

            }

            return loadStatus;

        })();

        return loadPromise;

    }


    /* =====================================================
       10. WAIT UNTIL LOADED
    ===================================================== */

    function waitUntilLoaded() {

        return loadAllSections();

    }


    /* =====================================================
       11. PUBLIC LOADER API
    ===================================================== */

    window.AddProjectLayoutLoader = Object.freeze({

        loadAllSections,

        waitUntilLoaded,

        getStatus: () => loadStatus,

        sectionFiles: SECTION_FILES.slice()

    });


    /* =====================================================
       12. AUTOMATIC INITIALIZATION
    ===================================================== */

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            loadAllSections,
            { once: true }
        );

    } else {

        loadAllSections();

    }

})();
