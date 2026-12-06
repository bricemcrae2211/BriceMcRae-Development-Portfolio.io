
"use strict";

/* =========================================================
   MY PROJECTS

   ONLY RESPONSIBLE FOR:
   01. Running ProjectLoader.
   02. Discovering local project JSON files.
   03. Creating one card iframe per JSON file.
   04. Creating one projectGroup per card.
   05. Saving card references.
   06. Announcing when cards are ready.

   PROJECT DEBUG AREAS ARE CREATED BY project-debug.js.
========================================================= */

(() => {

    const CARD_TEMPLATE =
        "../project-card/project-card.html";

    const INITIAL_CARD_HEIGHT = 100;

    /* =====================================================
       PAGE ELEMENTS
    ===================================================== */

    const container = document.getElementById(
        "projectCardsContainer"
    );

    const status = document.getElementById(
        "projectLoadStatus"
    );

    const jsonFoundCount = document.getElementById(
        "jsonFoundCount"
    );

    const projectCount = document.getElementById(
        "projectCount"
    );

    const emptyMessage = document.getElementById(
        "projectsEmpty"
    );

    const errorMessage = document.getElementById(
        "projectError"
    );


    /* =====================================================
       CREATE ONE PROJECT CARD
    ===================================================== */

    function createProjectCard(cardNumber, jsonFile) {

        const wrapper = document.createElement("div");

        wrapper.className = "projectGroup";

        wrapper.dataset.cardNumber =
            String(cardNumber);

        wrapper.dataset.jsonFile =
            jsonFile.url;


        /* =============================================
           CREATE CARD IFRAME
        ============================================= */

        const frame = document.createElement("iframe");

        frame.className = "projectCardSlot";

        frame.title =
            `Project Card ${cardNumber}`;

        frame.src = CARD_TEMPLATE;

        frame.loading = "eager";

        frame.style.width = "100%";

        frame.style.height =
            `${INITIAL_CARD_HEIGHT}px`;

        frame.style.border = "none";

        frame.style.display = "block";

        frame.setAttribute("scrolling", "no");


        /* =============================================
           ADD CARD TO WRAPPER
        ============================================= */

        wrapper.appendChild(frame);

        container.appendChild(wrapper);


        /* =============================================
           RETURN CARD REFERENCES
        ============================================= */

        return {

            cardNumber,

            jsonFile: jsonFile.url,

            filename: jsonFile.filename,

            folder: jsonFile.folder,

            wrapper,

            frame

        };

    }


    /* =====================================================
       LOAD PROJECT CARDS
    ===================================================== */

    async function loadProjectCards() {

        if (!container) {

            throw new Error(
                "projectCardsContainer was not found."
            );

        }

        if (!window.ProjectLoader) {

            throw new Error(
                "ProjectLoader is not available."
            );

        }

        if (
            typeof window.ProjectLoader.discoverProjectFiles !==
            "function"
        ) {

            throw new Error(
                "ProjectLoader.discoverProjectFiles() is missing."
            );

        }

        if (
            typeof window.ProjectLoader.getDiscoveredProjectFiles !==
            "function"
        ) {

            throw new Error(
                "ProjectLoader.getDiscoveredProjectFiles() is missing."
            );

        }


        /* =============================================
           RESET PAGE
        ============================================= */

        if (status) {

            status.textContent =
                "Discovering local project folders...";

        }

        container.replaceChildren();

        window.ProjectCards = [];

        window.ProjectCardsReady = false;


        /* =============================================
           RUN PROJECT LOADER
        ============================================= */

        await window.ProjectLoader.discoverProjectFiles();

        const jsonFiles =
            window.ProjectLoader.getDiscoveredProjectFiles();

        if (!Array.isArray(jsonFiles)) {

            throw new Error(
                "ProjectLoader did not return a valid JSON file list."
            );

        }


        /* =============================================
           CREATE ONE CARD PER JSON FILE
        ============================================= */

        const cards = [];

        jsonFiles.forEach(jsonFile => {

            if (
                !jsonFile ||
                !jsonFile.url
            ) {

                console.error(
                    "[MY PROJECTS] INVALID JSON FILE:",
                    jsonFile
                );

                return;

            }

            const card = createProjectCard(
                cards.length + 1,
                jsonFile
            );

            cards.push(card);

        });


        /* =============================================
           SAVE CARD REFERENCES
        ============================================= */

        window.ProjectCards = cards;


        /* =============================================
           UPDATE PAGE COUNTERS
        ============================================= */

        if (jsonFoundCount) {

            jsonFoundCount.textContent =
                String(jsonFiles.length);

        }

        if (projectCount) {

            projectCount.textContent =
                `${cards.length} projects`;

        }

        if (emptyMessage) {

            emptyMessage.hidden =
                cards.length !== 0;

        }

        if (errorMessage) {

            errorMessage.hidden = true;

            errorMessage.textContent = "";

        }


        /* =============================================
           UPDATE STATUS
        ============================================= */

        if (status) {

            status.textContent =
                `Found ${jsonFiles.length} JSON files. Created ${cards.length} project cards.`;

        }


        /* =============================================
           DEBUG REPORT
        ============================================= */

        console.log(
            "[MY PROJECTS] CARD CREATION COMPLETE:",
            {
                jsonFilesFound: jsonFiles.length,

                cardsCreated: cards.length

            }
        );

        console.table(
            cards.map(card => ({

                card: card.cardNumber,

                filename: card.filename,

                jsonFile: card.jsonFile,

                iframeCreated: Boolean(card.frame),

                wrapperCreated: Boolean(card.wrapper)

            }))
        );


        /* =============================================
           MARK CARDS READY
        ============================================= */

        window.ProjectCardsReady = true;


        /* =============================================
           ANNOUNCE CARDS TO PROJECT-DEBUG.JS
        ============================================= */

        window.dispatchEvent(
            new CustomEvent("projectCardsCreated", {

                detail: {

                    cards: cards,

                    jsonFilesFound: jsonFiles.length,

                    cardsCreated: cards.length

                }

            })
        );


        return cards;

    }


    /* =====================================================
       INITIALIZE
    ===================================================== */

    async function initialize() {

        try {

            await loadProjectCards();

        } catch (error) {

            console.error(
                "[MY PROJECTS] LOADING FAILED:",
                error
            );

            if (status) {

                status.textContent =
                    "Project card loading failed.";

            }

            if (errorMessage) {

                errorMessage.textContent =
                    error.message;

                errorMessage.hidden = false;

            }

        }

    }


    /* =====================================================
       START PAGE
    ===================================================== */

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
