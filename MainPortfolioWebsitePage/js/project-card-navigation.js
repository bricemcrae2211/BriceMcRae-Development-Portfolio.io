
"use strict";

(() => {

    /* =====================================================
       PROJECT CARD NAVIGATION

       RESPONSIBILITIES:
       01. Listen for the View Game button click.
       02. Ask ProjectCardURLLoader to build the URL.
       03. Display navigation debug information.
       04. Navigate the parent page to the destination.

       DOES NOT:
       - Read project JSON directly.
       - Build query parameters.
       - Gather card information.
       - Create debug windows.
       - Fetch project JSON.
    ===================================================== */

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
       NAVIGATE TO GAME PAGE

       URL creation is handled by ProjectCardURLLoader.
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

            const urlLoader = window.ProjectCardURLLoader;

            if (!urlLoader) {
                throw new Error(
                    "PROJECT CARD URL LOADER NOT FOUND.\n\n" +
                    "Expected window.ProjectCardURLLoader."
                );
            }

            if (
                typeof urlLoader.createDestination !== "function"
            ) {
                throw new Error(
                    "ProjectCardURLLoader.createDestination() is unavailable."
                );
            }


            /* =============================================
               GET COMPLETED DESTINATION URL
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
               DEBUG REPORT

               Debug only. Navigation does not depend on
               the debug window being enabled.
            ============================================= */

            const report = [

                "PROJECT CARD NAVIGATION REPORT",

                "==============================",

                "",

                "BUTTON CLICK DETECTED: YES",

                "URL LOADER FOUND: YES",

                "PROJECT DATA FOUND: YES",

                "",

                "PROJECT ID:",

                result.projectID,

                "",

                "PROJECT JSON URL:",

                result.jsonURL,

                "",

                "PROJECT JSON TITLE:",

                String(
                    result.project?.projectTitle ||
                    result.project?.title ||
                    result.project?.name ||
                    "Not supplied"
                ),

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

                "JSON FILENAME:",

                result.information.filename || "Not supplied",

                "",

                "DESTINATION URL:",

                result.destination,

                "",

                "PROJECT JSON FETCHED AGAIN: NO",

                "LOCAL STORAGE: NOT USED",

                "SESSION STORAGE: NOT USED",

                "PROJECT INFORMATION CACHE: NOT USED",

                "",

                "NAVIGATION: STARTING"

            ];

            logDebug(report.join("\n"));

            getDebug()?.showMessage(
                report.join("\n"),
                "Project Data Found - Opening Game Page"
            );


            /* =============================================
               NAVIGATE PARENT PAGE

               This is the only navigation operation.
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

       Navigation does not load the data.
       This event is only used for debug logging.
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

       Navigation does not handle JSON loading.
       This only reports the existing loader's failure.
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

        const urlLoader = window.ProjectCardURLLoader;

        const dataAPI = window.ProjectCardData;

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

        const urlLoader = window.ProjectCardURLLoader;

        const api = window.ProjectCardData;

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

            destination:
                urlLoader?.getGamePageURL?.() || null
        };

        if (api) {

            report.loaderData = {

                isLoaded:
                    api.isLoaded?.() ?? false,

                attempts:
                    api.getAttempts?.() ?? null,

                jsonURL:
                    api.getJSONURL?.() ?? null
            };
        }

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
