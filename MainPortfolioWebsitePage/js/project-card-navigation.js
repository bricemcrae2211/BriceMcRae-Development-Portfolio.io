
"use strict";

(() => {

    /* =====================================================
       PROJECT CARD NAVIGATION

       RESPONSIBILITIES:
       01. Listen for the View Game button click.
       02. Ask ProjectCardURLLoader to build the URL.
       03. Save the selected project to local storage.
       04. Display navigation debug information.
       05. Navigate the parent page.

       DOES NOT:
       - Fetch project JSON directly.
       - Build query parameters.
       - Create debug windows.
       - Clear selected project information.
    ===================================================== */

    const STORAGE_KEY = "selectedProjectInformation";

    let navigationInProgress = false;
    let buttonClickListenerInstalled = false;


    /* =====================================================
       GET DEBUG API
    ===================================================== */

    function getDebug() {
        return window.ProjectCardDebug || null;
    }


    /* =====================================================
       DEBUG LOG
    ===================================================== */

    function logDebug(...args) {

        const debug = getDebug();

        if (debug) {
            debug.log(...args);
        } else {
            console.log("[ProjectCardNavigation]", ...args);
        }
    }


    /* =====================================================
       SHOW ERROR
    ===================================================== */

    function showError(message, error = null) {

        const debug = getDebug();

        if (debug) {
            debug.showError(message, error);
            return;
        }

        console.error(
            "[ProjectCardNavigation]",
            message,
            error || ""
        );

        window.alert(
            message +
            (error?.message
                ? "\n\n" + error.message
                : "")
        );
    }


    /* =====================================================
       GET PROJECT FILENAME
    ===================================================== */

    function getProjectFilename(result) {

        if (result.information?.filename) {
            return result.information.filename;
        }

        try {

            return new URL(
                result.jsonURL
            ).pathname.split("/").pop() || "";

        } catch (error) {

            return "";
        }
    }


    /* =====================================================
       SAVE SELECTED PROJECT

       Uses the actual project ID returned by
       ProjectCardURLLoader.

       Storage key:
       selectedProjectInformation
    ===================================================== */

    function saveSelectedProject(result) {

        if (!result || typeof result !== "object") {
            throw new Error(
                "PROJECT INFORMATION WAS NOT SUPPLIED."
            );
        }

        const project = result.project;

        const projectID = String(
            result.projectID || ""
        ).trim();

        if (!projectID) {
            throw new Error(
                "CANNOT SAVE SELECTED PROJECT.\n\n" +
                "The actual project ID is missing."
            );
        }

        if (
            !project ||
            typeof project !== "object" ||
            Array.isArray(project)
        ) {
            throw new Error(
                "CANNOT SAVE SELECTED PROJECT.\n\n" +
                "The project JSON is invalid."
            );
        }

        if (
            typeof result.jsonURL !== "string" ||
            !result.jsonURL.trim()
        ) {
            throw new Error(
                "CANNOT SAVE SELECTED PROJECT.\n\n" +
                "The project JSON URL is missing."
            );
        }

        const information =
            result.information || {};

        const button =
            information.button || {};

        const card =
            information.card || {};

        const filename =
            getProjectFilename(result);

        const selectedProject = {

            success: true,

            version: 1,

            selectedAt: new Date().toISOString(),

            totalProjects: null,

            button: {

                id: button.id || null,

                number: button.number ?? null,

                name: button.name || "View Game"

            },

            card: {

                id: card.id || null,

                number: card.number ?? null,

                gridPosition: card.gridPosition ?? null,

                originalOrder: card.originalOrder ?? null,

                masonryColumn: card.masonryColumn ?? null,

                positionInColumn: card.positionInColumn ?? null

            },

            projectMetadata: {

                id: projectID,

                title:
                    project.projectTitle ||
                    project.title ||
                    project.name ||
                    filename

            },

            jsonFile: {

                name: filename,

                path: result.jsonURL

            },

            project: project,

            pageInformation: {

                destination: result.destination,

                projectID: projectID

            },

            transferReport: {

                saved: true,

                storageKey: STORAGE_KEY,

                projectID: projectID,

                jsonURL: result.jsonURL

            },

            completeSavedRecord: {

                projectID: projectID,

                filename: filename,

                buttonNumber: button.number ?? null,

                cardNumber: card.number ?? null

            }

        };


        /* =============================================
           SAVE TO LOCAL STORAGE
        ============================================= */

        try {

            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(selectedProject)
            );

        } catch (error) {

            throw new Error(
                "FAILED TO SAVE THE SELECTED PROJECT TO LOCAL STORAGE.\n\n" +
                error.message
            );
        }


        /* =============================================
           VERIFY SAVED INFORMATION
        ============================================= */

        let savedProject;

        try {

            savedProject = JSON.parse(
                localStorage.getItem(STORAGE_KEY)
            );

        } catch (error) {

            throw new Error(
                "THE SAVED PROJECT COULD NOT BE VERIFIED."
            );
        }

        if (
            !savedProject ||
            savedProject.projectMetadata?.id !== projectID
        ) {
            throw new Error(
                "THE SAVED PROJECT ID DOES NOT MATCH THE LOADED PROJECT ID."
            );
        }

        logDebug(
            "SELECTED PROJECT SAVED SUCCESSFULLY.",
            {
                storageKey: STORAGE_KEY,

                projectID: projectID,

                projectTitle:
                    savedProject.projectMetadata.title,

                jsonURL:
                    savedProject.jsonFile.path
            }
        );

        return savedProject;
    }


    /* =====================================================
       NAVIGATE TO GAME PAGE
    ===================================================== */

    function navigateToGamePage(button) {

        logDebug("VIEW GAME CLICK HANDLER STARTED.");

        if (navigationInProgress) {

            getDebug()?.showMessage(
                "Navigation is already in progress.",
                "Project Card"
            );

            return;
        }

        navigationInProgress = true;

        try {

            /* =============================================
               GET URL LOADER
            ============================================= */

            const urlLoader =
                window.ProjectCardURLLoader;

            if (!urlLoader) {
                throw new Error(
                    "PROJECT CARD URL LOADER NOT FOUND."
                );
            }

            if (
                typeof urlLoader.createDestination !== "function"
            ) {
                throw new Error(
                    "ProjectCardURLLoader.createDestination() IS UNAVAILABLE."
                );
            }


            /* =============================================
               CREATE DESTINATION
            ============================================= */

            const result =
                urlLoader.createDestination(button);

            if (
                !result ||
                typeof result.destination !== "string" ||
                !result.destination.trim()
            ) {
                throw new Error(
                    "THE URL LOADER DID NOT RETURN A VALID DESTINATION."
                );
            }


            /* =============================================
               SAVE SELECTED PROJECT

               IMPORTANT:
               This happens BEFORE navigation.
            ============================================= */

            const savedProject =
                saveSelectedProject(result);


            /* =============================================
               DEBUG REPORT
            ============================================= */

            const report = [

                "PROJECT CARD NAVIGATION REPORT",

                "==============================",

                "",

                "BUTTON CLICK DETECTED: YES",

                "URL LOADER FOUND: YES",

                "PROJECT DATA FOUND: YES",

                "PROJECT SAVED TO LOCAL STORAGE: YES",

                "",

                "STORAGE KEY:",

                STORAGE_KEY,

                "",

                "SAVED PROJECT ID:",

                savedProject.projectMetadata.id,

                "",

                "PROJECT JSON URL:",

                result.jsonURL,

                "",

                "PROJECT JSON TITLE:",

                savedProject.projectMetadata.title,

                "",

                "BUTTON INFORMATION:",

                JSON.stringify(
                    result.information.button,
                    null,
                    4
                ),

                "",

                "CARD INFORMATION:",

                JSON.stringify(
                    result.information.card,
                    null,
                    4
                ),

                "",

                "DESTINATION URL:",

                result.destination,

                "",

                "PROJECT JSON FETCHED AGAIN: NO",

                "PROJECT INFORMATION CACHE: NOT USED",

                "",

                "LOCAL STORAGE SAVE: VERIFIED",

                "",

                "NAVIGATION: STARTING"

            ];

            logDebug(report.join("\n"));

            getDebug()?.showMessage(
                report.join("\n"),
                "Project Saved - Opening Game Page"
            );


            /* =============================================
               NAVIGATE PARENT PAGE
            ============================================= */

            window.parent.location.assign(
                result.destination
            );

        } catch (error) {

            navigationInProgress = false;

            showError(
                error.message,
                error
            );
        }
    }


    /* =====================================================
       VIEW GAME BUTTON CLICK LISTENER
    ===================================================== */

    function installButtonClickListener() {

        if (buttonClickListenerInstalled) {
            return;
        }

        buttonClickListenerInstalled = true;

        document.addEventListener(
            "click",
            event => {

                const target = event.target;

                if (!(target instanceof Element)) {
                    return;
                }

                const button = target.closest(
                    "[data-view-game-button]"
                );

                if (!button) {
                    return;
                }

                event.preventDefault();
                event.stopPropagation();
                event.stopImmediatePropagation();

                logDebug(
                    "VIEW GAME BUTTON CLICK DETECTED:",
                    button
                );

                navigateToGamePage(button);

            },
            true
        );

        logDebug(
            "VIEW GAME CLICK LISTENER INSTALLED."
        );
    }


    /* =====================================================
       PROJECT DATA LOADED EVENT
    ===================================================== */

    document.addEventListener(
        "projectCardDataLoaded",
        event => {

            const detail = event.detail || {};

            logDebug(
                "PROJECT CARD DATA LOADED EVENT RECEIVED.",
                {
                    project: detail.project || null,

                    jsonURL:
                        detail.jsonURL ||
                        detail.record?.url ||
                        null
                }
            );
        }
    );


    /* =====================================================
       PROJECT DATA FAILED EVENT
    ===================================================== */

    document.addEventListener(
        "projectCardDataLoadFailed",
        event => {

            const detail = event.detail || {};

            const report = [

                "PROJECT CARD JSON LOADING FAILED",

                "================================",

                "",

                "JSON URL:",

                detail.jsonURL || "Not supplied",

                "",

                "ATTEMPTS:",

                detail.attempts ?? "Unknown",

                "",

                "The existing ProjectCardData loader could not load this card's JSON."

            ];

            logDebug(report.join("\n"));

            getDebug()?.showMessage(
                report.join("\n"),
                "Project JSON Loading Failed"
            );
        }
    );


    /* =====================================================
       INITIALIZE
    ===================================================== */

    function initializeProjectCardNavigation() {

        logDebug(
            "INITIALIZING PROJECT CARD NAVIGATION."
        );

        installButtonClickListener();

        const button = document.querySelector(
            "[data-view-game-button]"
        );

        const urlLoader =
            window.ProjectCardURLLoader;

        const dataAPI =
            window.ProjectCardData;

        logDebug(
            "PROJECT CARD NAVIGATION INITIALIZED.",
            {

                buttonFound: Boolean(button),

                urlLoaderAvailable:
                    Boolean(urlLoader),

                projectCardDataAPIAvailable:
                    Boolean(dataAPI),

                projectJSONLoaded:
                    Boolean(dataAPI?.isLoaded?.()),

                destination:
                    urlLoader?.getGamePageURL?.() || null

            }
        );
    }


    /* =====================================================
       PUBLIC NAVIGATION ACCESS
    ===================================================== */

    window.openGamePage = function() {

        const button = document.querySelector(
            "[data-view-game-button]"
        );

        if (!button) {

            showError(
                "VIEW GAME BUTTON NOT FOUND.\n\n" +
                "Expected selector:\n" +
                "[data-view-game-button]"
            );

            return;
        }

        navigateToGamePage(button);
    };


    /* =====================================================
       PUBLIC NAVIGATION STATUS
    ===================================================== */

    window.showProjectCardNavigationDebug = function() {

        const urlLoader =
            window.ProjectCardURLLoader;

        const api =
            window.ProjectCardData;

        let savedProject = null;

        try {

            savedProject = JSON.parse(
                localStorage.getItem(STORAGE_KEY)
            );

        } catch (error) {

            savedProject = null;
        }

        const report = {

            navigationInProgress,

            buttonFound: Boolean(
                document.querySelector(
                    "[data-view-game-button]"
                )
            ),

            urlLoaderAvailable:
                Boolean(urlLoader),

            projectCardDataAPIAvailable:
                Boolean(api),

            projectJSONLoaded:
                Boolean(api?.isLoaded?.()),

            selectedProjectSaved:
                Boolean(savedProject),

            savedProjectID:
                savedProject?.projectMetadata?.id || null,

            destination:
                urlLoader?.getGamePageURL?.() || null

        };

        getDebug()?.showMessage(
            JSON.stringify(report, null, 4),
            "Project Card Navigation Status"
        );

        if (!getDebug()) {
            console.log(
                "[ProjectCardNavigation] Status:",
                report
            );
        }
    };


    /* =====================================================
       DOM READY
    ===================================================== */

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initializeProjectCardNavigation,
            { once: true }
        );

    } else {

        initializeProjectCardNavigation();
    }


    /* =====================================================
       FINAL SCRIPT REPORT
    ===================================================== */

    logDebug(
        "PROJECT CARD NAVIGATION SCRIPT LOADED."
    );

})();
