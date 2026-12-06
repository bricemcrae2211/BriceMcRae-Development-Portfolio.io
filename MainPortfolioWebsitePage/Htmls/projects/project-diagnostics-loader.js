"use strict";

/* =========================================
   PROJECT DIAGNOSTICS LOADER

   RESPONSIBILITIES:
   01. Fetch project-diagnostics.html.
   02. Insert the diagnostics component.
   03. Prevent duplicate insertion.
   04. Notify other scripts when loaded.

   DOES NOT:
   - Load project cards.
   - Generate analysis results.
   - Control individual card debug areas.
========================================= */

(() => {

    const CONFIG = {
        targetId: "projectDiagnosticsContainer",
        htmlUrl: "project-diagnostics.html"
    };

    const scriptURL =
        document.currentScript?.src || document.baseURI;

    let loadPromise = null;

    function initialize() {

        if (loadPromise) {
            return loadPromise;
        }

        const target =
            document.getElementById(CONFIG.targetId);

        if (!target) {
            const error = new Error(
                "Target container not found: " + CONFIG.targetId
            );

            console.error(
                "[PROJECT DIAGNOSTICS LOADER]",
                error
            );

            return Promise.resolve(false);
        }

        if (target.dataset.loaded === "true") {
            return Promise.resolve(true);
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
                throw new Error("Diagnostics HTML is empty.");
            }

            target.innerHTML = html;
            target.dataset.loaded = "true";

            window.dispatchEvent(
                new CustomEvent("projectDiagnosticsLoaded")
            );

            console.log(
                "[PROJECT DIAGNOSTICS LOADER] Loaded."
            );

            return true;

        })()
            .catch(error => {
                console.error(
                    "[PROJECT DIAGNOSTICS LOADER]",
                    error
                );

                return false;
            })
            .finally(() => {
                loadPromise = null;
            });

        return loadPromise;
    }

    window.ProjectDiagnosticsLoader = Object.freeze({
        load: initialize
    });

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initialize, { once: true });
    } else {
        initialize();
    }
})();
