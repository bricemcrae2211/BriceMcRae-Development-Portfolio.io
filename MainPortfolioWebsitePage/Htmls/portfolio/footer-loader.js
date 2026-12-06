
"use strict";

/* =====================================================
   PORTFOLIO FOOTER LOADER

   PURPOSE:
   01. Find the empty footer container.
   02. Load footer.html.
   03. Insert footer HTML.
   04. Allow container to expand naturally.
   05. Verify footer insertion.
   06. Report loading errors.
   07. Dispatch footer loaded event.

   DEBUG:
   Set FOOTER_DEBUG to true to enable alerts.
===================================================== */

(function () {

    /* =====================================
       01. CONFIGURATION
    ====================================== */

    const FOOTER_FILE = "./footer.html";

    const FOOTER_CONTAINER_ID =
        "portfolioFooterContainer";

    const FOOTER_DEBUG = false;


    /* =====================================
       02. DEBUG FUNCTIONS
    ====================================== */

    function debugLog(message) {

        if (!FOOTER_DEBUG) return;

        console.log("[FOOTER LOADER] " + message);

    }

    function debugAlert(message) {

        if (!FOOTER_DEBUG) return;

        alert("[FOOTER LOADER]\n\n" + message);

    }


    /* =====================================
       03. LOAD FOOTER
    ====================================== */

    async function loadFooter() {

        debugLog("Starting footer loading.");

        try {

            /* FIND CONTAINER */

            const container =
                document.getElementById(
                    FOOTER_CONTAINER_ID
                );

            if (!container) {

                throw new Error(
                    "Footer container not found: " +
                    FOOTER_CONTAINER_ID
                );

            }

            debugLog("Footer container found.");


            /* PREPARE CONTAINER */

            container.style.height = "auto";
            container.style.minHeight = "0";
            container.style.width = "100%";
            container.style.display = "block";
            container.style.overflow = "visible";


            /* FETCH FOOTER */

            debugLog(
                "Requesting: " + FOOTER_FILE
            );

            const response = await fetch(
                FOOTER_FILE,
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

            debugLog("Footer file found.");


            /* READ HTML */

            const footerHTML =
                await response.text();

            if (!footerHTML.trim()) {

                throw new Error(
                    "Footer HTML file is empty."
                );

            }


            /* INSERT FOOTER */

            container.innerHTML = footerHTML;

            debugLog("Footer HTML inserted.");


            /* VERIFY FOOTER */

            const footer =
                container.querySelector("footer");

            if (!footer) {

                throw new Error(
                    "Footer element was not found."
                );

            }


            /* AUTOMATIC EXPANSION */

            container.style.height = "auto";
            container.style.minHeight = "0";
            container.style.overflow = "visible";


            /* SUCCESS */

            debugLog("Footer loaded successfully.");

            debugAlert(
                "FOOTER LOADED SUCCESSFULLY!"
            );


            /* DISPATCH EVENT */

            document.dispatchEvent(
                new CustomEvent(
                    "portfolioFooterLoaded",
                    {
                        detail: {
                            container: container,
                            footer: footer
                        }
                    }
                )
            );


        } catch (error) {

            console.error(
                "[FOOTER LOADER] Loading failed:",
                error
            );

            debugAlert(
                "FOOTER LOADING FAILED!\n\n" +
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
            loadFooter,
            { once: true }
        );

    } else {

        loadFooter();

    }

})();
