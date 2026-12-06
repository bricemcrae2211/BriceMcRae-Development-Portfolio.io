"use strict";

/* =========================================================
   PROJECT DEBUG ANALYSIS
   Populates the existing GOOD / BAD diagnostics panel.
========================================================= */

window.ProjectDebug = (() => {
    function addItem(container, message, good) {
        if (!container) return;

        const item = document.createElement("div");
        item.className = good ? "projectDebugGoodItem" : "projectDebugBadItem";
        item.textContent = message;
        container.appendChild(item);
    }

    function analyze(options = {}) {
        const elements = options.elements || {};
        const projects = Array.isArray(options.loadedProjects)
            ? options.loadedProjects
            : [];
        const files = Array.isArray(options.discoveredProjectFiles)
            ? options.discoveredProjectFiles
            : [];

        const good = [];
        const bad = [];

        const check = (condition, success, failure) => {
            (condition ? good : bad).push(condition ? success : failure);
        };

        check(
            Boolean(window.ProjectLoader),
            "Local ProjectLoader is connected.",
            "ProjectLoader is missing."
        );

        check(
            typeof window.ProjectLoader?.discoverProjectFiles === "function",
            "Local folder discovery function is available.",
            "Local folder discovery function is missing."
        );

        check(
            typeof window.ProjectLoader?.loadFilesWithConcurrency === "function",
            "Local JSON loading function is available.",
            "Local JSON loading function is missing."
        );

        check(
            Boolean(window.ProjectImport),
            "ProjectImport validation module is connected.",
            "ProjectImport is missing."
        );

        check(
            Boolean(window.ProjectInfo),
            "ProjectInfo module is connected.",
            "ProjectInfo is missing."
        );

        check(
            projects.length > 0,
            projects.length + " project record(s) loaded.",
            "No project records were loaded."
        );

        check(
            files.length >= projects.length,
            files.length + " local JSON file(s) discovered.",
            "Some discovered files do not have corresponding project records."
        );

        const valid = projects.filter(project => project.valid !== false);
        const invalid = projects.filter(project => project.valid === false);

        check(
            invalid.length === 0,
            "All loaded project JSON passed validation.",
            invalid.length + " project JSON file(s) failed validation."
        );

        check(
            Boolean(elements.cards),
            "Project card container exists.",
            "Project card container is missing."
        );

        check(
            Boolean(elements.allProjectInformationContent),
            "Complete project information container exists.",
            "Complete project information container is missing."
        );

        const cardGroups = elements.cards
            ? elements.cards.querySelectorAll(".projectGroup")
            : [];

        check(
            cardGroups.length === projects.length,
            cardGroups.length + " project card group(s) are displayed.",
            "Displayed card groups (" + cardGroups.length +
                ") do not match loaded records (" + projects.length + ")."
        );

        const iframes = elements.cards
            ? elements.cards.querySelectorAll("iframe.projectCardSlot")
            : [];

        check(
            iframes.length === projects.length,
            "Each loaded project has a card iframe.",
            "Card iframe count does not match loaded project count."
        );

        check(
            typeof options.getColumnCount === "function",
            "Masonry column calculation is available.",
            "Masonry column calculation is missing."
        );

        if (typeof options.getColumnCount === "function") {
            const columns = options.getColumnCount();
            check(
                columns === 1 || columns === 2,
                "Masonry currently uses " + columns + " column(s).",
                "Masonry returned an unexpected column count."
            );
        }

        if (window.ProjectLoader?.getSettings) {
            const settings = window.ProjectLoader.getSettings();
            check(
                settings.source === "local" && settings.github === false,
                "Loading source is local folders; GitHub loading is disabled.",
                "Loader settings do not confirm local-only loading."
            );
        }

        const scanReport = window.ProjectLoader?.getScanReport?.();
        if (scanReport) {
            good.push(
                "Folder scan: " +
                scanReport.projectFoldersScanned +
                " project folder(s), " +
                scanReport.subfoldersScanned +
                " immediate subfolder(s), " +
                scanReport.jsonFilesFound +
                " JSON file(s)."
            );

            scanReport.errors.forEach(error => {
                bad.push("Folder scan warning: " + error);
            });
        }

        if (elements.debugGoodList) {
            elements.debugGoodList.replaceChildren();
            good.forEach(message =>
                addItem(elements.debugGoodList, message, true)
            );
        }

        if (elements.debugBadList) {
            elements.debugBadList.replaceChildren();
            if (bad.length === 0) {
                addItem(elements.debugBadList, "No problems detected.", true);
            } else {
                bad.forEach(message =>
                    addItem(elements.debugBadList, message, false)
                );
            }
        }

        if (elements.debugStatus) {
            elements.debugStatus.textContent =
                bad.length === 0 ? "Analysis complete — GOOD" :
                    "Analysis complete — issues found";
        }

        if (elements.debugSummary) {
            elements.debugSummary.textContent =
                "Discovered: " + files.length +
                " | Loaded: " + projects.length +
                " | Valid: " + valid.length +
                " | Invalid: " + invalid.length +
                " | GOOD: " + good.length +
                " | BAD: " + bad.length;
        }

        if (elements.debugWindow) {
            elements.debugWindow.hidden = false;
        }

        if (elements.analyzeButton) {
            elements.analyzeButton.disabled = false;
        }

        return {
            good,
            bad,
            total: projects.length,
            valid: valid.length,
            invalid: invalid.length
        };
    }

    return Object.freeze({ analyze });
})();
