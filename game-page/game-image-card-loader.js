
"use strict";

(function () {

    /* =====================================================
       SETTINGS
    ===================================================== */

    const CARD_HTML = new URL(
        "01-Html's/Htmls/game-page/game-image-card.html",
        window.location.origin
    ).href;

    const SLOT_SELECTOR =
        '.project-image-slot[data-image-slot="true"]';

    const CARD_SELECTOR = ".screenshot-card";

    const GITHUB_REPOSITORY =
        "https://github.com/bricemcrae2211/BriceMcRae-Development-Portfolio.io";

    const GITHUB_RAW =
        "https://raw.githubusercontent.com/bricemcrae2211/BriceMcRae-Development-Portfolio.io";

    const GITHUB_BRANCH = "main";

    let cardTemplate = null;
    let loadingHTML = null;
    let loadingCards = false;
    let scheduled = false;


    /* =====================================================
       GET SELECTED PROJECT INFORMATION
    ===================================================== */

    function getProjectInformation() {

        if (window.SelectedProjectInformation) {
            return window.SelectedProjectInformation;
        }

        if (window.selectedProjectInformation) {
            return window.selectedProjectInformation;
        }

        try {

            const stored = localStorage.getItem(
                "selectedProjectInformation"
            );

            if (stored) {
                return JSON.parse(stored);
            }

        } catch (error) {

            console.error(
                "[Card Loader] Could not read selected project information:",
                error
            );

        }

        return null;
    }


    /* =====================================================
       GET PROJECT JSON
    ===================================================== */

    function getProject() {

        const information = getProjectInformation();

        if (
            window.ProjectImageSlotCreator &&
            typeof window.ProjectImageSlotCreator.getProject === "function"
        ) {

            const project =
                window.ProjectImageSlotCreator.getProject();

            if (project) return project;
        }

        if (
            information &&
            information.projectJSON
        ) {

            return information.projectJSON;
        }

        if (
            information &&
            information.projectTitle
        ) {

            return information;
        }

        return null;
    }


    /* =====================================================
       GET ACTUAL PROJECT FOLDER FROM JSON PATH
    ===================================================== */

    function getProjectFolder(project) {

        const information = getProjectInformation();

        const jsonPath =
            information?.jsonPath ||
            information?.projectInformation?.jsonPath ||
            information?.completeSavedRecord?.jsonPath ||
            project?.jsonPath ||
            "";

        /*
           EXAMPLE:

           projects/asfasfasAFAGDSAGSDasfasfas/project.json

           ACTUAL FOLDER:

           projects/asfasfasAFAGDSAGSDasfasfas/

           NEVER ASSUME THE FOLDER MATCHES projectTitle.
        */

        if (jsonPath) {

            let cleanJSONPath = String(jsonPath)
                .replace(/\\/g, "/")
                .split("?")[0]
                .split("#")[0];

            try {

                if (/^https?:\/\//i.test(cleanJSONPath)) {

                    cleanJSONPath =
                        new URL(cleanJSONPath).pathname;
                }

            } catch (error) {

                console.warn(
                    "[Card Loader] Could not parse JSON URL:",
                    error
                );

            }

            cleanJSONPath = cleanJSONPath.replace(/^\/+/, "");

            const folderPath = cleanJSONPath.substring(
                0,
                cleanJSONPath.lastIndexOf("/")
            );

            if (folderPath) {

                console.log(
                    "[Card Loader] Actual project folder:",
                    folderPath
                );

                return folderPath.replace(/\/+$/, "") + "/";
            }
        }

        /*
           FALLBACK ONLY
        */

        if (!project?.projectTitle) {

            throw new Error(
                "Project folder and JSON path are missing."
            );
        }

        console.warn(
            "[Card Loader] JSON path unavailable. Using project title fallback."
        );

        return "projects/" +
            encodeURIComponent(project.projectTitle) +
            "/";
    }


    /* =====================================================
       CLEAN IMAGE PATH
    ===================================================== */

    function cleanImagePath(imagePath, projectFolder) {

        let cleanPath = String(imagePath)
            .replace(/\\/g, "/")
            .replace(/^\/+/, "")
            .replace(/^\.\/+/, "");

        const cleanFolder = projectFolder
            .replace(/\/+$/, "");

        /*
           REMOVE PROJECT FOLDER IF ALREADY INCLUDED.
        */

        if (cleanPath.startsWith(cleanFolder + "/")) {

            cleanPath = cleanPath.substring(
                cleanFolder.length + 1
            );
        }

        /*
           REMOVE PROJECTS DIRECTORY IF ALREADY INCLUDED.
        */

        if (cleanPath.startsWith("projects/")) {

            const parts = cleanPath.split("/");

            const folderParts = cleanFolder.split("/");

            if (parts[1] === folderParts[1]) {

                cleanPath = parts.slice(2).join("/");
            }
        }

        return cleanPath;
    }


    /* =====================================================
       ENCODE GITHUB PATH
    ===================================================== */

    function encodeGitHubPath(path) {

        return path
            .split("/")
            .map(encodeURIComponent)
            .join("/");
    }


    /* =====================================================
       GITHUB FILE URL
    ===================================================== */

    function getGitHubFileURL(projectFolder, imagePath) {

        if (!imagePath) return "";

        const cleanPath = cleanImagePath(
            imagePath,
            projectFolder
        );

        return (
            GITHUB_REPOSITORY +
            "/blob/" +
            GITHUB_BRANCH +
            "/" +
            encodeGitHubPath(projectFolder + cleanPath)
        );
    }


    /* =====================================================
       GITHUB RAW IMAGE URL
    ===================================================== */

    function getGitHubRawImageURL(projectFolder, imagePath) {

        if (!imagePath) return "";

        const cleanPath = cleanImagePath(
            imagePath,
            projectFolder
        );

        return (
            GITHUB_RAW +
            "/" +
            GITHUB_BRANCH +
            "/" +
            encodeGitHubPath(projectFolder + cleanPath)
        );
    }


    /* =====================================================
       LOAD CARD HTML
    ===================================================== */

    async function loadCardHTML() {

        if (cardTemplate) return cardTemplate;

        if (loadingHTML) return loadingHTML;

        loadingHTML = (async function () {

            const response = await fetch(CARD_HTML);

            if (!response.ok) {

                throw new Error(
                    "Could not load game-image-card.html: HTTP " +
                    response.status
                );
            }

            const html = await response.text();

            const parsed = new DOMParser().parseFromString(
                html,
                "text/html"
            );

            /*
               LOAD CARD CSS
            */

            parsed.querySelectorAll("style").forEach(
                function (source, index) {

                    const id = "game-image-card-style-" + index;

                    if (document.getElementById(id)) return;

                    const style = document.createElement("style");

                    style.id = id;
                    style.textContent = source.textContent;

                    document.head.appendChild(style);
                }
            );

            cardTemplate = parsed.querySelector(CARD_SELECTOR);

            if (!cardTemplate) {

                throw new Error(
                    "No .screenshot-card found in game-image-card.html"
                );
            }

            return cardTemplate;

        })();

        try {

            return await loadingHTML;

        } finally {

            loadingHTML = null;
        }
    }


    /* =====================================================
       SET CARD IMAGE
    ===================================================== */

    function setCardImage(card, imagePath, imageURL) {

        const image = card.querySelector(".screenshot-image");

        const container = card.querySelector(
            ".screenshot-image-container"
        );

        if (!image) {

            console.error(
                "[Card Loader] Card image element is missing."
            );

            return;
        }

        image.alt = imagePath;

        if (image.dataset.loadedPath === imagePath) {
            return;
        }

        image.dataset.loadedPath = imagePath;

        if (container) {
            container.classList.remove("image-error");
        }

        image.onerror = function () {

            console.error(
                "[Card Loader] Image could not load:",
                imageURL
            );

            if (container) {
                container.classList.add("image-error");
            }
        };

        image.onload = function () {

            if (container) {
                container.classList.remove("image-error");
            }

            console.log(
                "[Card Loader] Image loaded:",
                imagePath
            );
        };

        image.src = imageURL;
    }


    /* =====================================================
       SET DESCRIPTION
    ===================================================== */

    function setCardDescription(card, githubFileURL) {

        const description = card.querySelector(
            ".screenshot-description"
        );

        if (!description) return;

        description.replaceChildren();

        const link = document.createElement("a");

        link.href = githubFileURL;

        link.textContent = githubFileURL;

        link.target = "_blank";

        link.rel = "noopener noreferrer";

        link.title = "Open image file in GitHub";

        description.appendChild(link);
    }


    /* =====================================================
       CARD LAYOUT
    ===================================================== */

    function applyLayout(slot, card) {

        slot.style.display = "flex";
        slot.style.flexDirection = "column";
        slot.style.width = "100%";
        slot.style.height = "auto";
        slot.style.minHeight = "0";
        slot.style.overflow = "visible";
        slot.style.boxSizing = "border-box";

        card.style.display = "flex";
        card.style.flexDirection = "column";
        card.style.width = "100%";
        card.style.height = "100%";
        card.style.minHeight = "0";
        card.style.boxSizing = "border-box";
        card.style.overflow = "hidden";
    }


    /* =====================================================
       LOAD PROJECT CARDS
    ===================================================== */

    async function loadCards() {

        if (loadingCards) return;

        loadingCards = true;

        try {

            const project = getProject();

            if (!project) {

                console.warn(
                    "[Card Loader] Waiting for project JSON."
                );

                return;
            }

            /*
               GET ACTUAL PROJECT FOLDER FROM JSON PATH.
            */

            const projectFolder = getProjectFolder(project);

            const screenshots =
                project.projectImages?.screenshots || [];

            const slots = document.querySelectorAll(
                SLOT_SELECTOR
            );

            if (!slots.length) return;

            const template = await loadCardHTML();

            let created = 0;

            slots.forEach(function (slot) {

                /*
                   GET EXACT IMAGE PATH FROM SLOT.
                */

                const imagePath =
                    slot.dataset.imagePath ||
                    slot._projectImageInformation?.path ||
                    "";

                if (!imagePath) {

                    console.warn(
                        "[Card Loader] Missing image path:",
                        slot
                    );

                    return;
                }

                /*
                   VERIFY IMAGE EXISTS IN JSON.
                */

                const screenshotExists = screenshots.some(
                    function (screenshot) {

                        return screenshot.path === imagePath;
                    }
                );

                if (!screenshotExists) {

                    console.warn(
                        "[Card Loader] Image not found in JSON:",
                        imagePath
                    );

                    return;
                }

                /*
                   BUILD GITHUB URLS.
                */

                const githubFileURL = getGitHubFileURL(
                    projectFolder,
                    imagePath
                );

                const rawImageURL = getGitHubRawImageURL(
                    projectFolder,
                    imagePath
                );

                /*
                   CREATE CARD.
                */

                let card = slot.querySelector(CARD_SELECTOR);

                if (!card) {

                    card = template.cloneNode(true);

                    slot.appendChild(card);

                    created++;
                }

                /*
                   LOAD IMAGE INSIDE CARD.
                */

                setCardImage(
                    card,
                    imagePath,
                    rawImageURL
                );

                /*
                   SET GITHUB FILE LINK.
                */

                setCardDescription(
                    card,
                    githubFileURL
                );

                /*
                   APPLY LAYOUT.
                */

                applyLayout(
                    slot,
                    card
                );

            });

            console.log(
                "[Card Loader] Project:",
                project.projectTitle
            );

            console.log(
                "[Card Loader] Actual project folder:",
                projectFolder
            );

            console.log(
                "[Card Loader] JSON screenshots:",
                screenshots.length
            );

            console.log(
                "[Card Loader] Slots:",
                slots.length
            );

            console.log(
                "[Card Loader] Cards created:",
                created
            );

            document.dispatchEvent(
                new CustomEvent("projectImageCardsCreated", {
                    detail: {
                        total: slots.length,
                        created: created,
                        project: project.projectTitle,
                        projectFolder: projectFolder
                    }
                })
            );

        } catch (error) {

            console.error(
                "[Card Loader] Loading failed:",
                error
            );

        } finally {

            loadingCards = false;
        }
    }


    /* =====================================================
       SCHEDULE LOADING
    ===================================================== */

    function scheduleLoad() {

        if (scheduled) return;

        scheduled = true;

        requestAnimationFrame(function () {

            scheduled = false;

            loadCards();

        });
    }


    /* =====================================================
       OBSERVE NEW SLOTS
    ===================================================== */

    function startObserver() {

        const observer = new MutationObserver(
            function (mutations) {

                for (const mutation of mutations) {

                    for (const node of mutation.addedNodes) {

                        if (node.nodeType !== 1) continue;

                        if (
                            node.matches(SLOT_SELECTOR) ||
                            node.querySelector(SLOT_SELECTOR)
                        ) {

                            scheduleLoad();

                            return;
                        }
                    }
                }
            }
        );

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }


    /* =====================================================
       PUBLIC API
    ===================================================== */

    window.GameImageCardLoader = {
        load: scheduleLoad
    };


    /* =====================================================
       START
    ===================================================== */

    function start() {

        startObserver();

        scheduleLoad();
    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            start,
            { once: true }
        );

    } else {

        start();
    }

})();
