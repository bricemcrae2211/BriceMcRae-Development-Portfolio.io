"use strict";

/* =========================================
   ALL PROJECT INFORMATION LOADER

   RESPONSIBILITIES:
   01. Fetch all-project-information.html.
   02. Insert the information component.
   03. Prevent duplicate insertion.
   04. Notify other scripts when loaded.

   DOES NOT:
   - Load project cards.
   - Load project JSON.
   - Generate individual card debug areas.
   - Perform project analysis.
========================================= */

(() => {

    const CONFIG = {
        targetId: "allProjectInformationContainer",
        htmlUrl: "all-project-information.html"
    };

    const scriptURL =
        document.currentScript?.src || document.baseURI;

    let loadPromise = null;

    async function initialize() {

        if (loadPromise) {
            return loadPromise;
        }

        const target = document.getElementById(CONFIG.targetId);

        if (!target) {
            console.error("[ALL PROJECT INFORMATION LOADER] Target container not found.");
            return false;
        }

        if (target.dataset.loaded === "true") {
            return true;
        }

        loadPromise = (async () => {

            const response = await fetch(
                new URL(CONFIG.htmlUrl, scriptURL).href,
                { cache: "no-store" }
            );

            if (!response.ok) {
                throw new Error(
                    `HTTP ${response.status}: ${CONFIG.htmlUrl}`
                );
            }

            const html = await response.text();

            if (!html.trim()) {
                throw new Error(
                    "All project information HTML is empty."
                );
            }

            target.innerHTML = html;
            target.dataset.loaded = "true";

            window.dispatchEvent(
                new CustomEvent("allProjectInformationLoaded")
            );

            console.log("[ALL PROJECT INFORMATION LOADER] Loaded.");

            return true;

        })()
            .catch(error => {
                console.error(
                    "[ALL PROJECT INFORMATION LOADER]",
                    error
                );

                target.textContent =
                    "All project information could not be loaded.";

                return false;
            })
            .finally(() => {
                loadPromise = null;
            });

        return loadPromise;
    }

    window.AllProjectInformationLoader = Object.freeze({
        load: initialize
    });

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initialize, { once: true });
    } else {
        initialize();
    }
})();
