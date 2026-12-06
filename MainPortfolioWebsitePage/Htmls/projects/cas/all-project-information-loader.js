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

    async function initialize() {
        const target = document.getElementById(CONFIG.targetId);

        if (!target) {
            console.error("[ALL PROJECT INFORMATION LOADER] Target container not found.");
            return;
        }

        if (target.dataset.loaded === "true") return;

        try {
            const response = await fetch(CONFIG.htmlUrl, { cache: "no-store" });
            if (!response.ok) throw new Error(`HTTP ${response.status}: ${CONFIG.htmlUrl}`);

            const html = await response.text();
            if (!html.trim()) throw new Error("All project information HTML is empty.");

            target.innerHTML = html;
            target.dataset.loaded = "true";

            window.dispatchEvent(new CustomEvent("allProjectInformationLoaded"));
            console.log("[ALL PROJECT INFORMATION LOADER] Loaded.");
        } catch (error) {
            console.error("[ALL PROJECT INFORMATION LOADER]", error);
        }
    }

    window.AllProjectInformationLoader = { load: initialize };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initialize, { once: true });
    } else {
        initialize();
    }
})();
