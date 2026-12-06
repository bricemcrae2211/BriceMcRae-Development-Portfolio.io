"use strict";

/* =====================================================
   PORTFOLIO NAVIGATION LOADER

   PURPOSE:
   01. Find the navigation container.
   02. Load navigation.html.
   03. Insert navigation HTML.
   04. Verify navigation was inserted.
   05. Report loading errors.
   06. Dispatch navigation loaded event.

   DEBUG:
   Set NAVIGATION_DEBUG to true to enable alerts.
===================================================== */

(function () {

    /* =====================================================
       01. CONFIGURATION
    ===================================================== */

    const NAVIGATION_FILE = "./navigation.html";

    const NAVIGATION_CONTAINER_ID =
        "portfolioNavigationContainer";

    const NAVIGATION_DEBUG = false;


    /* =====================================================
       02. DEBUG FUNCTIONS
    ===================================================== */

    function debugLog(message) {

        if (!NAVIGATION_DEBUG) return;

        console.log("[NAVIGATION LOADER] " + message);

    }


    function debugAlert(message) {

        if (!NAVIGATION_DEBUG) return;

        alert("[NAVIGATION LOADER]\n\n" + message);

    }


    /* =====================================================
       03. LOAD NAVIGATION
    ===================================================== */

    async function loadNavigation() {

        debugLog("Starting navigation loading.");

        try {

            const container = document.getElementById(
                NAVIGATION_CONTAINER_ID
            );

            if (!container) {

                throw new Error(
                    "Navigation container not found: " +
                    NAVIGATION_CONTAINER_ID
                );

            }

            debugLog("Navigation container found.");


            /* PREPARE CONTAINER */

            container.style.height = "auto";
            container.style.minHeight = "0";
            container.style.width = "100%";
            container.style.display = "block";
            container.style.overflow = "visible";


            /* REQUEST HTML */

            debugLog(
                "Requesting: " + NAVIGATION_FILE
            );

            const response = await fetch(
                NAVIGATION_FILE,
                {
                    method: "GET",
                    cache: "no-store"
                }
            );

            if (!response.ok) {

                throw new Error(
                    "HTTP " +
                    response.status +
                    " - " +
                    response.statusText
                );

            }

            debugLog("Navigation file found.");


            /* READ HTML */

            const navigationHTML = await response.text();

            if (!navigationHTML.trim()) {

                throw new Error(
                    "Navigation HTML file is empty."
                );

            }


            /* INSERT HTML */

            container.innerHTML = navigationHTML;

            debugLog("Navigation HTML inserted.");


            /* VERIFY NAVIGATION */

            const navigation = container.querySelector(
                "nav.main-navigation"
            );

            if (!navigation) {

                throw new Error(
                    "Navigation element .main-navigation was not found."
                );

            }


            /* FINAL CONTAINER SETTINGS */

            container.style.height = "auto";
            container.style.minHeight = "0";
            container.style.overflow = "visible";


            /* SUCCESS */

            debugLog("Navigation loaded successfully.");

            debugAlert(
                "NAVIGATION LOADED SUCCESSFULLY!"
            );


            /* DISPATCH EVENT */

            document.dispatchEvent(
                new CustomEvent(
                    "portfolioNavigationLoaded",
                    {
                        detail: {
                            container: container,
                            navigation: navigation
                        }
                    }
                )
            );


        } catch (error) {

            console.error(
                "[NAVIGATION LOADER] Loading failed:",
                error
            );

            debugAlert(
                "NAVIGATION LOADING FAILED!\n\n" +
                error.message
            );

        }

    }


    /* =====================================================
       04. START LOADER
    ===================================================== */

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            loadNavigation,
            { once: true }
        );

    } else {

        loadNavigation();

    }

})();