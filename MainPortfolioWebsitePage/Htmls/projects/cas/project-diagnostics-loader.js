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

    async function initialize() {
        const target = document.getElementById(CONFIG.targetId);

        if (!target) {
            console.error("[PROJECT DIAGNOSTICS LOADER] Target container not found.");
            return;
        }

        if (target.dataset.loaded === "true") return;

        try {
            const response = await fetch(CONFIG.htmlUrl, { cache: "no-store" });
            if (!response.ok) throw new Error(`HTTP ${response.status}: ${CONFIG.htmlUrl}`);

            const html = await response.text();
            if (!html.trim()) throw new Error("Diagnostics HTML is empty.");

            target.innerHTML = html;
            target.dataset.loaded = "true";

            window.dispatchEvent(new CustomEvent("projectDiagnosticsLoaded"));
            console.log("[PROJECT DIAGNOSTICS LOADER] Loaded.");
        } catch (error) {
            console.error("[PROJECT DIAGNOSTICS LOADER]", error);
        }
    }

    window.ProjectDiagnosticsLoader = { load: initialize };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initialize, { once: true });
    } else {
        initialize();
    }
})();
