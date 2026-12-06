
"use strict";

/* =====================================================
   PORTFOLIO COVER LOADER

   PURPOSE:
   01. Find the empty cover container.
   02. Load cover.html.
   03. Insert cover HTML.
   04. Allow container to expand naturally.
   05. Verify cover insertion.
   06. Report loading errors.
   07. Dispatch cover loaded event.

   DEBUG:
   Set COVER_DEBUG to true to enable alerts.
===================================================== */

(function () {

    /* =====================================
       01. CONFIGURATION
    ====================================== */

    const COVER_FILE = "./cover.html";

    const COVER_CONTAINER_ID =
        "portfolioCoverContainer";

    const COVER_DEBUG = false;


    /* =====================================
       02. DEBUG FUNCTIONS
    ====================================== */

    function debugLog(message) {

        if (!COVER_DEBUG) return;

        console.log("[COVER LOADER] " + message);

    }

    function debugAlert(message) {

        if (!COVER_DEBUG) return;

        alert("[COVER LOADER]\n\n" + message);

    }


    /* =====================================
       03. LOAD COVER
    ====================================== */

    async function loadCover() {

        debugLog("Starting cover loading.");

        try {

            /* FIND CONTAINER */

            const container =
                document.getElementById(
                    COVER_CONTAINER_ID
                );

            if (!container) {

                throw new Error(
                    "Cover container not found: " +
                    COVER_CONTAINER_ID
                );

            }

            debugLog("Cover container found.");


            /* PREPARE CONTAINER */

            container.style.height = "auto";
            container.style.minHeight = "0";
            container.style.width = "100%";
            container.style.display = "block";
            container.style.overflow = "visible";


            /* FETCH COVER */

            debugLog(
                "Requesting: " + COVER_FILE
            );

            const response = await fetch(
                COVER_FILE,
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

            debugLog("Cover file found.");


            /* READ HTML */

            const coverHTML =
                await response.text();

            if (!coverHTML.trim()) {

                throw new Error(
                    "Cover HTML file is empty."
                );

            }


            /* INSERT COVER */

            container.innerHTML = coverHTML;

            debugLog("Cover HTML inserted.");


            /* VERIFY COVER */

            const cover =
                container.querySelector(
                    ".introduction"
                );

            if (!cover) {

                throw new Error(
                    "Cover section .introduction was not found."
                );

            }


            /* AUTOMATIC EXPANSION */

            container.style.height = "auto";
            container.style.minHeight = "0";
            container.style.overflow = "visible";


            /* SUCCESS */

            debugLog("Cover loaded successfully.");

            debugAlert(
                "COVER LOADED SUCCESSFULLY!"
            );


            /* DISPATCH EVENT */

            document.dispatchEvent(
                new CustomEvent(
                    "portfolioCoverLoaded",
                    {
                        detail: {
                            container: container,
                            cover: cover
                        }
                    }
                )
            );


        } catch (error) {

            console.error(
                "[COVER LOADER] Loading failed:",
                error
            );

            debugAlert(
                "COVER LOADING FAILED!\n\n" +
                error.message
            );

        }

    }


    /* =====================================
       04. START LOADER
    ====================================== */

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            loadCover,
            { once: true }
        );

    } else {

        loadCover();

    }

})();
