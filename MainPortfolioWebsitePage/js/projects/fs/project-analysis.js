"use strict";

/* =========================================================
   PROJECT ANALYSIS CONTROLLER
========================================================= */

window.ProjectAnalysis = (() => {
    let initialized = false;
    let getData = null;

    function initialize(dataProvider) {
        if (initialized) return;

        if (typeof dataProvider !== "function") {
            throw new Error(
                "ProjectAnalysis.initialize requires a data provider function."
            );
        }

        getData = dataProvider;
        initialized = true;

        const button = document.getElementById("analyzeButton");

        if (button) {
            button.addEventListener("click", analyze);
        }
    }

    function analyze() {
        if (!initialized || typeof getData !== "function") {
            console.error("ProjectAnalysis has not been initialized.");
            return false;
        }

        if (
            !window.ProjectDebug ||
            typeof window.ProjectDebug.analyze !== "function"
        ) {
            console.error("ProjectDebug.analyze is unavailable.");
            return false;
        }

        try {
            return window.ProjectDebug.analyze(getData());
        } catch (error) {
            console.error("Project analysis failed:", error);
            return false;
        }
    }

    function openWindow() {
        const panel = document.getElementById("debugWindow");
        if (panel) panel.hidden = false;
    }

    function closeWindow() {
        const panel = document.getElementById("debugWindow");
        if (panel) panel.hidden = true;
    }

    return Object.freeze({
        initialize,
        analyze,
        openWindow,
        closeWindow
    });
})();
