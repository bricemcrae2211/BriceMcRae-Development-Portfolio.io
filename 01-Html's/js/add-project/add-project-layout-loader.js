
"use strict";

/* =========================================================
   ADD PROJECT SECTION HTML LOADER

   RESPONSIBILITIES:
   - Load all 19 project sections.
   - Preserve section order.
   - Insert sections into the main page.
   - Resolve section CSS paths.
   - Activate inline scripts.
   - Wait until all sections are loaded.
   - Notify other scripts when loading finishes.

   DOES NOT:
   - Load project JSON.
   - Save project information.
   - Modify account information.
========================================================= */

(() => {

    /* =====================================================
       01. SECTION FOLDER
    ===================================================== */

    const SECTION_FOLDER = "sections/";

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

    let loadPromise = null;
    let loadStatus = null;

    /* =====================================================
       03. ACTION BUTTONS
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
       04. REWRITE STYLESHEET PATHS
    ===================================================== */

    function rewriteStylesheetPaths(fragment, sectionURL) {

        fragment
            .querySelectorAll('link[rel="stylesheet"][href]')
            .forEach(link => {

                const href = link.getAttribute("href")?.trim();

                if (!href) return;

                if (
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
       05. LOAD ONE SECTION
    ===================================================== */

    async function fetchSection(sectionFile) {

        const sectionURL = new URL(
            SECTION_FOLDER + sectionFile,
            document.baseURI
        );

        const response = await fetch(
            sectionURL.href,
            { cache: "no-store" }
        );

        if (!response.ok) {

            throw new Error(
                "Unable to load " + sectionFile +
                " (HTTP " + response.status + ")"
            );

        }

        const html = await response.text();

        const template = document.createElement("template");

        template.innerHTML = html.trim();

        const section = template.content.querySelector("section");

        if (!section) {

            throw new Error(
                sectionFile + " does not contain a section element."
            );

        }

        rewriteStylesheetPaths(
            template.content,
            sectionURL
        );

        return template.content;

    }

    /* =====================================================
       06. ACTIVATE INLINE SCRIPTS
    ===================================================== */

    function activateInlineScripts(container) {

        container.querySelectorAll("script").forEach(currentScript => {

            if (currentScript.src) return;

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
       07. DISPLAY SECTION ERRORS
    ===================================================== */

    function showSectionError(container, sectionFile, error) {

        const message = document.createElement("div");

        message.className = "section-error";

        message.textContent =
            "Could not load " + sectionFile + ": " + error.message;

        container.appendChild(message);

    }

    /* =====================================================
       08. LOAD ALL 19 SECTIONS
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

            container.replaceChildren();

            const loading = document.createElement("div");

            loading.className = "section-loading";

            loading.textContent =
                "Loading all project sections...";

            container.appendChild(loading);

            container.setAttribute(
                "aria-busy",
                "true"
            );

            setActionButtonsEnabled(false);

            /* =============================================
               LOAD ALL SECTIONS
            ============================================= */

            const sections = await Promise.all(

                SECTION_FILES.map(async file => {

                    try {

                        return {
                            file,
                            fragment: await fetchSection(file)
                        };

                    } catch (error) {

                        return {
                            file,
                            error
                        };

                    }

                })

            );

            /* =============================================
               INSERT SECTIONS IN ORDER
            ============================================= */

            container.replaceChildren();

            sections.forEach(section => {

                if (section.fragment) {

                    container.appendChild(
                        section.fragment
                    );

                } else {

                    showSectionError(
                        container,
                        section.file,
                        section.error
                    );

                    console.error(
                        "[ADD PROJECT] Section failed to load:",
                        section.file,
                        section.error
                    );

                }

            });

            /* =============================================
               ACTIVATE INLINE SCRIPTS
            ============================================= */

            activateInlineScripts(container);

            /* =============================================
               GENERATE LOAD STATUS
            ============================================= */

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

            /* =============================================
               UPDATE ACTION BUTTONS
            ============================================= */

            setActionButtonsEnabled(
                loadStatus.failed === 0
            );

            container.setAttribute(
                "aria-busy",
                "false"
            );

            /* =============================================
               NOTIFY OTHER SCRIPTS
            ============================================= */

            document.documentElement.dataset.projectLayoutLoaded =
                "true";

            document.dispatchEvent(

                new CustomEvent("projectLayoutLoaded", {

                    detail: loadStatus

                })

            );

            console.info(
                "[ADD PROJECT] Loaded " +
                loadStatus.successful +
                "/" +
                loadStatus.total +
                " sections."
            );

            return loadStatus;

        })();

        return loadPromise;

    }

    /* =====================================================
       09. WAIT UNTIL LOADED
    ===================================================== */

    function waitUntilLoaded() {

        return loadAllSections();

    }

    /* =====================================================
       10. PUBLIC API
    ===================================================== */

    window.AddProjectLayoutLoader = Object.freeze({

        loadAllSections,

        waitUntilLoaded,

        getStatus: () => loadStatus,

        sectionFiles: SECTION_FILES.slice()

    });

    /* =====================================================
       11. INITIALIZE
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
