"use strict";

/* =========================================================
   PROJECT CARD COVER LOADER

   ALL IMAGE INFORMATION COMES FROM project.json.

   - Reads the existing project.json path.
   - Reads the cover image path from project.json.
   - Resolves the image relative to project.json.
   - Loads the cover image when a path exists.
   - If no image path exists, keeps the existing
     No Project Image placeholder.

   NO PROJECT ID DISPLAY.
   NO COVER DEBUG TEXT.
   NO COVER ERROR REPORTS.
   NO HARDCODED IMAGE PATHS.
   ========================================================= */

(function () {

    /* =====================================================
       01. SETTINGS
       ===================================================== */

    const SETTINGS = {

        CARD_SELECTOR: "#projectCard",

        IMAGE_SELECTOR: '[data-project-field="image"]',

        CONTAINER_SELECTOR: "[data-project-image-container]",

        TIMEOUT: 20000

    };


    /* =====================================================
       02. STATE
       ===================================================== */

    const state = {

        started: false,

        loading: false,

        jsonURL: "",

        projectDirectory: "",

        coverPath: "",

        coverURL: ""

    };


    /* =====================================================
       03. GET EXISTING CARD
       ===================================================== */

    function getCard() {

        return document.querySelector(
            SETTINGS.CARD_SELECTOR
        );

    }


    function getElements() {

        const card = getCard();

        if (!card) return null;

        return {

            card,

            container: card.querySelector(
                SETTINGS.CONTAINER_SELECTOR
            ),

            image: card.querySelector(
                SETTINGS.IMAGE_SELECTOR
            )

        };

    }


    /* =====================================================
       04. RESET COVER

       Keep the existing placeholder.
       Do not add any text or reports.
       ===================================================== */

    function resetCover() {

        const elements = getElements();

        if (!elements) return;

        if (elements.image) {

            elements.image.hidden = true;

            elements.image.removeAttribute("src");

            elements.image.alt = "Project thumbnail";

        }

        if (elements.container) {

            const placeholder =
                elements.container.querySelector(
                    ".thumbnail-placeholder"
                );

            if (placeholder) {

                placeholder.style.display = "";

            }

            const information =
                elements.container.querySelector(
                    ".project-cover-information"
                );

            if (information) {

                information.remove();

            }

        }

    }


    /* =====================================================
       05. GET EXISTING JSON PATH
       ===================================================== */

    function getJSONPath() {

        const elements = getElements();

        if (!elements) return null;

        const card = elements.card;

        const possiblePaths = [

            card.dataset.jsonPath,

            card.dataset.jsonFile,

            card.dataset.projectJsonPath,

            card.dataset.projectJSONPath,

            card.dataset.projectPath,

            card.dataset.jsonUrl,

            card.dataset.jsonURL

        ];

        for (const value of possiblePaths) {

            if (
                typeof value === "string" &&
                value.trim()
            ) {

                return value.trim();

            }

        }


        /* Check the iframe containing this card. */

        const frame = window.frameElement;

        if (frame) {

            const framePaths = [

                frame.dataset.jsonPath,

                frame.dataset.jsonFile,

                frame.dataset.projectJsonPath,

                frame.dataset.projectPath

            ];

            for (const value of framePaths) {

                if (
                    typeof value === "string" &&
                    value.trim()
                ) {

                    return value.trim();

                }

            }

        }


        /* Check URL parameters. */

        const currentURL = new URL(
            window.location.href
        );

        const parameters = [

            "jsonPath",

            "jsonFile",

            "projectJsonPath",

            "projectPath"

        ];

        for (const parameter of parameters) {

            const value =
                currentURL.searchParams.get(parameter);

            if (value) {

                return value;

            }

        }

        return null;

    }


    /* =====================================================
       06. NORMALIZE JSON URL
       ===================================================== */

    function normalizeJSONURL(path) {

        if (!path) return null;

        try {

            const url = new URL(
                path,
                document.baseURI
            );

            if (
                url.hostname === "github.com" &&
                url.pathname.includes("/blob/")
            ) {

                url.hostname =
                    "raw.githubusercontent.com";

                url.pathname = url.pathname.replace(
                    "/blob/",
                    "/"
                );

                url.search = "";

                url.hash = "";

            }

            return url.href;

        } catch (error) {

            return null;

        }

    }


    /* =====================================================
       07. GET PROJECT DIRECTORY
       ===================================================== */

    function getProjectDirectory(jsonURL) {

        return new URL(
            ".",
            jsonURL
        ).href;

    }


    /* =====================================================
       08. FETCH EXISTING PROJECT JSON
       ===================================================== */

    async function fetchProjectJSON(jsonURL) {

        const response = await fetch(jsonURL, {

            method: "GET",

            cache: "no-cache"

        });

        if (!response.ok) {

            throw new Error(
                "Could not load project.json."
            );

        }

        const data = await response.json();

        if (
            !data ||
            typeof data !== "object" ||
            Array.isArray(data)
        ) {

            throw new Error(
                "Invalid project.json."
            );

        }

        return data;

    }


    /* =====================================================
       09. GET COVER IMAGE PATH
       ===================================================== */

    function getCoverPath(data) {

        const projectImages = data.projectImages;


        /* Primary source: projectImages.cover */

        if (
            projectImages &&
            typeof projectImages.cover === "string" &&
            projectImages.cover.trim()
        ) {

            return projectImages.cover.trim();

        }


        /* Secondary source: projectImages.allImages */

        if (
            projectImages &&
            Array.isArray(projectImages.allImages)
        ) {

            const coverEntry =
                projectImages.allImages.find(image => {

                    return (

                        image &&

                        typeof image.path === "string" &&

                        image.path.trim() &&

                        image.path.toLowerCase().includes("cover")

                    );

                });

            if (coverEntry) {

                return coverEntry.path.trim();

            }

        }


        /* Third source: exportedFiles.images */

        if (
            data.exportedFiles &&
            Array.isArray(data.exportedFiles.images)
        ) {

            const coverEntry =
                data.exportedFiles.images.find(image => {

                    return (

                        image &&

                        typeof image.path === "string" &&

                        image.path.trim() &&

                        image.path.toLowerCase().includes("cover")

                    );

                });

            if (coverEntry) {

                return coverEntry.path.trim();

            }

        }


        /* Fourth source: saveReport.uploaded */

        if (
            data.saveReport &&
            Array.isArray(data.saveReport.uploaded)
        ) {

            const coverEntry =
                data.saveReport.uploaded.find(image => {

                    return (

                        image &&

                        image.type === "IMAGE" &&

                        typeof image.path === "string" &&

                        image.path.trim() &&

                        image.path.toLowerCase().includes("cover")

                    );

                });

            if (coverEntry) {

                return coverEntry.path.trim();

            }

        }

        return null;

    }


    /* =====================================================
       10. RESOLVE COVER IMAGE URL
       ===================================================== */

    function resolveCoverURL(path) {

        if (!path) return null;

        try {

            const url = new URL(

                path,

                state.projectDirectory

            );


            /* Convert GitHub blob URLs to raw URLs. */

            if (
                url.hostname === "github.com" &&
                url.pathname.includes("/blob/")
            ) {

                url.hostname =
                    "raw.githubusercontent.com";

                url.pathname = url.pathname.replace(
                    "/blob/",
                    "/"
                );

                url.search = "";

                url.hash = "";

            }

            return url.href;

        } catch (error) {

            return null;

        }

    }


    /* =====================================================
       11. LOAD COVER IMAGE
       ===================================================== */

    function loadCoverImage(url) {

        return new Promise(resolve => {

            const elements = getElements();

            if (!elements || !elements.image) {

                resolve(false);

                return;

            }

            const image = elements.image;

            let finished = false;

            const timeout = setTimeout(() => {

                finish(false);

            }, SETTINGS.TIMEOUT);


            function finish(success) {

                if (finished) return;

                finished = true;

                clearTimeout(timeout);

                image.removeEventListener(
                    "load",
                    onLoad
                );

                image.removeEventListener(
                    "error",
                    onError
                );


                if (success) {

                    image.hidden = false;

                    image.alt = "Project thumbnail";

                    const placeholder =
                        elements.container.querySelector(
                            ".thumbnail-placeholder"
                        );

                    if (placeholder) {

                        placeholder.style.display = "none";

                    }

                } else {

                    image.hidden = true;

                    image.removeAttribute("src");

                    const placeholder =
                        elements.container.querySelector(
                            ".thumbnail-placeholder"
                        );

                    if (placeholder) {

                        placeholder.style.display = "";

                    }

                }

                resolve(success);

            }


            function onLoad() {

                finish(true);

            }


            function onError() {

                finish(false);

            }


            image.addEventListener(
                "load",
                onLoad
            );

            image.addEventListener(
                "error",
                onError
            );

            image.hidden = false;

            image.src = url;


            if (image.complete) {

                if (image.naturalWidth > 0) {

                    onLoad();

                } else {

                    onError();

                }

            }

        });

    }


    /* =====================================================
       12. MAIN PROCESS
       ===================================================== */

    async function process() {

        if (state.loading) return;

        const elements = getElements();

        if (!elements) return;

        state.loading = true;

        resetCover();

        try {

            /* A. Get the assigned JSON path. */

            const assignedPath = getJSONPath();

            if (!assignedPath) {

                return;

            }


            /* B. Normalize the JSON URL. */

            state.jsonURL =
                normalizeJSONURL(assignedPath);

            if (!state.jsonURL) {

                return;

            }


            /* C. Find the project JSON directory. */

            state.projectDirectory =
                getProjectDirectory(state.jsonURL);


            /* D. Load the existing project JSON. */

            const data = await fetchProjectJSON(
                state.jsonURL
            );


            /* E. Read the cover image path. */

            const coverPath = getCoverPath(data);

            /*
               IMPORTANT:

               No cover path means no uploaded cover image.

               Leave the existing No Project Image
               placeholder displayed.

               Do not display project ID.
               Do not display debug text.
               Do not display a report.
            */

            if (!coverPath) {

                resetCover();

                return;

            }


            /* F. Resolve the image relative to project.json. */

            state.coverPath = coverPath;

            const coverURL =
                resolveCoverURL(coverPath);

            if (!coverURL) {

                resetCover();

                return;

            }


            /* G. Load the cover image. */

            state.coverURL = coverURL;

            await loadCoverImage(coverURL);

        } catch (error) {

            /*
               Keep failures out of the cover.

               The existing placeholder remains visible.
            */

            resetCover();

            console.error(
                "[PROJECT CARD COVER LOADER]",
                error
            );

        } finally {

            state.loading = false;

        }

    }


    /* =====================================================
       13. PUBLIC API
       ===================================================== */

    window.ProjectCardCoverLoader = {

        start: process,

        refresh: function () {

            state.jsonURL = "";

            state.projectDirectory = "";

            state.coverPath = "";

            state.coverURL = "";

            return process();

        },

        getStatus: function () {

            return {

                started: state.started,

                loading: state.loading,

                jsonURL: state.jsonURL,

                projectDirectory:
                    state.projectDirectory,

                coverPath: state.coverPath,

                coverURL: state.coverURL

            };

        }

    };


    /* =====================================================
       14. INITIALIZE
       ===================================================== */

    function initialize() {

        if (state.started) return;

        if (!getCard()) return;

        state.started = true;

        process();

    }


    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialize,
            { once: true }
        );

    } else {

        initialize();

    }

})();