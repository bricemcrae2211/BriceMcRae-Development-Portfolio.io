
"use strict";

(() => {

    /* =====================================================
       PROJECT CARD URL LOADER

       RESPONSIBILITIES:
       01. Read the existing ProjectCardData API.
       02. Get the loaded project's information.
       03. Get the existing card and button information.
       04. Build the complete game-page URL.

       DOES NOT:
       - Fetch project JSON.
       - Use storage.
       - Use a cache.
       - Navigate to another page.
       - Create debug windows.
    ===================================================== */

    const SETTINGS = Object.freeze({

        GAME_PAGE_URL:
            "../../../ProjectsPage/Htmls/game-page/game-page.html"

    });


    /* =====================================================
       GET LOADED PROJECT INFORMATION
    ===================================================== */

    function getLoadedProjectInformation() {

        const api = window.ProjectCardData;

        if (!api) {
            throw new Error(
                "PROJECT CARD DATA API NOT FOUND.\n\n" +
                "Expected window.ProjectCardData."
            );
        }

        if (typeof api.isLoaded !== "function") {
            throw new Error(
                "ProjectCardData.isLoaded() is unavailable."
            );
        }

        if (!api.isLoaded()) {

            const attempts =
                typeof api.getAttempts === "function"
                    ? api.getAttempts()
                    : "Unknown";

            throw new Error(
                "PROJECT JSON HAS NOT FINISHED LOADING.\n\n" +
                "Loading attempts: " + attempts
            );
        }

        if (typeof api.getProject !== "function") {
            throw new Error(
                "ProjectCardData.getProject() is unavailable."
            );
        }

        const project = api.getProject();

        if (
            !project ||
            typeof project !== "object" ||
            Array.isArray(project)
        ) {
            throw new Error(
                "PROJECT JSON DATA IS EMPTY OR INVALID."
            );
        }

        if (typeof api.getJSONURL !== "function") {
            throw new Error(
                "ProjectCardData.getJSONURL() is unavailable."
            );
        }

        const jsonURL = api.getJSONURL();

        if (
            typeof jsonURL !== "string" ||
            !jsonURL.trim()
        ) {
            throw new Error(
                "THE PROJECT JSON URL IS MISSING."
            );
        }

        const record =
            typeof api.getRecord === "function"
                ? api.getRecord()
                : null;

        const normalizedURL = new URL(
            jsonURL,
            document.baseURI
        );

        if (
            normalizedURL.protocol !== "http:" &&
            normalizedURL.protocol !== "https:"
        ) {
            throw new Error(
                "INVALID PROJECT JSON URL PROTOCOL."
            );
        }

        if (
            normalizedURL.origin !== window.location.origin
        ) {
            throw new Error(
                "PROJECT JSON URL IS NOT ON THE CURRENT WEBSITE.\n\n" +
                normalizedURL.href
            );
        }

        normalizedURL.hash = "";

        return {
            project,
            jsonURL: normalizedURL.href,
            record
        };
    }


    /* =====================================================
       GET PROJECT ID
    ===================================================== */

    function getProjectID(project) {

        return String(
            project?.projectId ||
            project?.id ||
            ""
        ).trim();
    }


    /* =====================================================
       GET CARD INFORMATION
    ===================================================== */

    function getCardInformation(button) {

        const frame = window.frameElement;

        const wrapper = frame?.closest(".projectGroup");

        const cardContainer = frame?.closest(
            ".projectCardContainer"
        );

        const cardElement =
            document.querySelector("[data-project-card]") ||
            document.getElementById("projectCard");

        const numberElement = cardElement?.querySelector(
            "[data-project-card-number]"
        );

        const rawNumber =
            numberElement?.textContent?.trim() ||
            frame?.dataset.cardNumber ||
            wrapper?.dataset.cardNumber ||
            cardElement?.dataset.projectNumber ||
            cardElement?.dataset.cardNumber ||
            "";

        const parsedNumber = parseInt(
            String(rawNumber).replace("#", "").trim(),
            10
        );

        const cardNumber = Number.isFinite(parsedNumber)
            ? parsedNumber
            : null;

        const filename =
            frame?.dataset.projectFilename ||
            frame?.dataset.jsonFilename ||
            wrapper?.dataset.projectFilename ||
            wrapper?.dataset.jsonFilename ||
            cardElement?.dataset.projectFilename ||
            cardElement?.dataset.jsonFilename ||
            null;

        let gridPosition = null;

        try {

            const api =
                window.parent.ProjectInfo ||
                window.ProjectInfo;

            if (
                api &&
                typeof api.getGridPosition === "function"
            ) {
                gridPosition = api.getGridPosition(
                    wrapper ||
                    cardContainer ||
                    cardElement
                );
            }

        } catch (error) {

            window.ProjectCardDebug?.log(
                "Grid position unavailable:",
                error
            );
        }

        return {

            button: {

                id:
                    button.id ||
                    button.dataset.buttonId ||
                    null,

                number: cardNumber,

                name:
                    button.dataset.buttonName ||
                    button.getAttribute("aria-label") ||
                    button.textContent.trim() ||
                    "View Game"
            },

            card: {

                id:
                    cardElement?.id ||
                    cardElement?.dataset.projectCardId ||
                    cardElement?.dataset.cardId ||
                    null,

                number: cardNumber,

                gridPosition:
                    gridPosition?.gridPosition ??
                    (Number(cardElement?.dataset.gridPosition) || null),

                originalOrder:
                    Number(
                        wrapper?.dataset.projectOrder ||
                        cardElement?.dataset.projectOrder
                    ) || null,

                masonryColumn:
                    gridPosition?.column ?? null,

                positionInColumn:
                    gridPosition?.positionInColumn ?? null
            },

            filename
        };
    }


    /* =====================================================
       BUILD GAME PAGE URL
    ===================================================== */

    function buildGamePageURL(
        project,
        jsonURL,
        information
    ) {

        const projectID = getProjectID(project);

        if (!projectID) {
            throw new Error(
                "PROJECT ID NOT FOUND IN THE LOADED JSON.\n\n" +
                "Expected projectId or id."
            );
        }

        let parentURL;

        try {

            parentURL = window.parent.location.href;

        } catch (error) {

            throw new Error(
                "COULD NOT ACCESS THE PARENT PROJECTS PAGE URL."
            );
        }

        const gamePageURL = new URL(
            SETTINGS.GAME_PAGE_URL,
            parentURL
        );


        /* =============================================
           PROJECT INFORMATION
        ============================================= */

        gamePageURL.searchParams.set(
            "projectId",
            projectID
        );

        gamePageURL.searchParams.set(
            "projectPath",
            jsonURL
        );


        /* =============================================
           BUTTON INFORMATION
        ============================================= */

        gamePageURL.searchParams.set(
            "buttonID",
            information.button.id || ""
        );

        gamePageURL.searchParams.set(
            "buttonNumber",
            information.button.number ?? ""
        );

        gamePageURL.searchParams.set(
            "buttonName",
            information.button.name
        );


        /* =============================================
           CARD INFORMATION
        ============================================= */

        gamePageURL.searchParams.set(
            "cardID",
            information.card.id || ""
        );

        gamePageURL.searchParams.set(
            "cardNumber",
            information.card.number ?? ""
        );

        gamePageURL.searchParams.set(
            "gridPosition",
            information.card.gridPosition ?? ""
        );

        gamePageURL.searchParams.set(
            "originalOrder",
            information.card.originalOrder ?? ""
        );

        gamePageURL.searchParams.set(
            "masonryColumn",
            information.card.masonryColumn ?? ""
        );

        gamePageURL.searchParams.set(
            "positionInColumn",
            information.card.positionInColumn ?? ""
        );


        /* =============================================
           JSON FILE INFORMATION
        ============================================= */

        gamePageURL.searchParams.set(
            "filename",
            information.filename || ""
        );

        return gamePageURL;
    }


    /* =====================================================
       CREATE DESTINATION

       Public function called by project-card-navigation.js.
    ===================================================== */

    function createDestination(button) {

        if (!(button instanceof Element)) {
            throw new Error(
                "A valid View Game button was not supplied."
            );
        }

        const loadedInformation =
            getLoadedProjectInformation();

        const project = loadedInformation.project;

        const jsonURL = loadedInformation.jsonURL;

        const projectID = getProjectID(project);

        if (!projectID) {
            throw new Error(
                "THE LOADED PROJECT JSON DOES NOT CONTAIN A PROJECT ID."
            );
        }

        const information = getCardInformation(button);

        const destinationURL = buildGamePageURL(
            project,
            jsonURL,
            information
        );

        return {

            project,

            projectID,

            jsonURL,

            record: loadedInformation.record,

            information,

            destinationURL,

            destination: destinationURL.href
        };
    }


    /* =====================================================
       PUBLIC URL LOADER API
    ===================================================== */

    window.ProjectCardURLLoader = Object.freeze({

        createDestination,

        getLoadedProjectInformation,

        getProjectID,

        getCardInformation,

        buildGamePageURL,

        getGamePageURL: function() {
            return SETTINGS.GAME_PAGE_URL;
        }

    });


    console.log(
        "[ProjectCardURLLoader] URL loader initialized.",
        SETTINGS.GAME_PAGE_URL
    );

})();
