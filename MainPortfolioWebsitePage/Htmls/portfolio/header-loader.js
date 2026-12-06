
"use strict";

/* =====================================================
   PORTFOLIO HEADER LOADER

   PURPOSE:
   01. Find the empty header container.
   02. Load header.html.
   03. Insert the header HTML.
   04. Allow the container to expand naturally.
   05. Preserve header content and layout.
   06. Report loading errors.
   07. Dispatch header loaded event.

   DEBUG:
   Set HEADER_DEBUG to true to enable alerts.

   IMPORTANT:
   - No fixed container height.
   - No fixed header height.
   - Container expands to fit its content.
===================================================== */

(function () {

    /* =====================================
       01. CONFIGURATION
    ====================================== */

    const HEADER_LOADER_SCRIPT =
        document.currentScript;

    const HEADER_FILE = new URL(
        "./header.html",
        HEADER_LOADER_SCRIPT?.src || document.baseURI
    ).href;

    const HEADER_CONTAINER_ID =
        "portfolioHeaderContainer";

    const HEADER_DEBUG = false;


    /* =====================================
       02. DEBUG FUNCTIONS
    ====================================== */

    function debugLog(message) {

        if (!HEADER_DEBUG) return;

        console.log("[HEADER LOADER] " + message);

    }

    function debugAlert(message) {

        if (!HEADER_DEBUG) return;

        alert("[HEADER LOADER]\n\n" + message);

    }


    /* =====================================
       03. FIND HEADER CONTAINER
    ====================================== */

    function getHeaderContainer() {

        const container =
            document.getElementById(
                HEADER_CONTAINER_ID
            );

        if (!container) {

            throw new Error(
                "Header container not found: " +
                HEADER_CONTAINER_ID
            );

        }

        return container;

    }


    /* =====================================
       04. PREPARE HEADER CONTAINER
    ====================================== */

    function prepareHeaderContainer(container) {

        /*
           Allow the container to expand
           according to its loaded content.
        */

        container.style.height = "auto";

        container.style.minHeight = "0";

        container.style.width = "100%";

        container.style.display = "block";

        container.style.overflow = "visible";

        debugLog(
            "Header container prepared for automatic expansion."
        );

    }


    /* =====================================
       05. LOAD HEADER HTML
    ====================================== */

    async function loadHeader() {

        debugLog("Starting header loading.");

        try {

            /* FIND CONTAINER */

            const headerContainer =
                getHeaderContainer();

            debugLog("Header container found.");


            /* PREPARE CONTAINER */

            prepareHeaderContainer(
                headerContainer
            );


            /* FETCH HEADER FILE */

            debugLog(
                "Requesting: " + HEADER_FILE
            );

            const response = await fetch(
                HEADER_FILE,
                {
                    method: "GET",
                    cache: "no-store"
                }
            );


            /* CHECK RESPONSE */

            if (!response.ok) {

                throw new Error(
                    "HTTP " +
                    response.status +
                    " - " +
                    response.statusText
                );

            }

            debugLog("Header file found.");


            /* READ HTML */

            const headerHTML =
                await response.text();


            if (!headerHTML.trim()) {

                throw new Error(
                    "Header HTML file is empty."
                );

            }

            debugLog("Header HTML read successfully.");


            /* INSERT HEADER */

            headerContainer.innerHTML =
                headerHTML;


            /* ENSURE AUTOMATIC EXPANSION */

            headerContainer.style.height = "auto";

            headerContainer.style.minHeight = "0";

            headerContainer.style.overflow = "visible";


            debugLog("Header inserted successfully.");


            /* VERIFY INSERTION */

            const loadedHeader =
                headerContainer.querySelector("header#top");

            if (!loadedHeader) {

                throw new Error(
                    "Header HTML loaded, but header#top was not found."
                );

            }


            /* SUCCESS */

            debugLog("Header verification successful.");

            debugAlert(
                "HEADER LOADED SUCCESSFULLY!"
            );


            /* DISPATCH EVENT */

            document.dispatchEvent(
                new CustomEvent(
                    "portfolioHeaderLoaded",
                    {
                        detail: {
                            container: headerContainer,
                            header: loadedHeader
                        }
                    }
                )
            );


        } catch (error) {

            console.error(
                "[HEADER LOADER] Loading failed:",
                error
            );

            debugAlert(
                "HEADER LOADING FAILED!\n\n" +
                error.message
            );

        }

    }


    /* =====================================
       06. START LOADER
    ====================================== */

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            loadHeader,
            {
                once: true
            }
        );

    } else {

        loadHeader();

    }

})();
