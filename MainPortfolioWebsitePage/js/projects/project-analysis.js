"use strict";

window.ProjectAnalysis = (() => {

    let initialized = false;
    const debugMessages = new Map();

    function getProjectData() {

        const loader = window.ProjectLoader;

        return {
            projectsFolderFound:
                loader?.getProjectsFolderFound?.() === true,
            files:
                loader?.getDiscoveredProjectFiles?.() || [],
            folders:
                loader?.getDiscoveredFolders?.() || [],
            slots:
                window.ProjectSlotMaker?.getAll?.() || []
        };

    }

    function addEntry(list, text, isGood) {

        list.push({
            text,
            isGood
        });

    }

    function renderEntries(container, entries, className) {

        container.replaceChildren();

        if (entries.length === 0) {

            const empty = document.createElement("p");

            empty.className = "debugEmpty";
            empty.textContent = "No issues found.";

            container.appendChild(empty);
            return;

        }

        entries.forEach(entry => {

            const element = document.createElement("div");

            element.className = `debugEntry ${className}`;
            element.textContent = entry.text;

            container.appendChild(element);

        });

    }

    function renderDebugMessages() {

        const lists = [
            document.getElementById("debugGoodList"),
            document.getElementById("debugBadList")
        ];

        if (lists.some(list => !list)) {
            return;
        }

        lists.forEach(list => {

            list.querySelectorAll("[data-external-debug-message]")
                .forEach(element => element.remove());

            if (
                debugMessages.size > 0 &&
                list.querySelector(".debugEmpty")
            ) {
                list.replaceChildren();
            }

        });

        debugMessages.forEach(item => {

            const list = document.getElementById(
                item.isGood
                    ? "debugGoodList"
                    : "debugBadList"
            );

            const element = document.createElement("div");

            element.className = `debugEntry ${item.isGood ? "good" : "bad"}`;
            element.dataset.externalDebugMessage = "true";
            element.dataset.debugMessageKey = item.key;
            element.textContent = item.message;

            list.appendChild(element);

        });

    }

    function addDebugMessage(message, isGood = true, key = message) {

        const cleanMessage = String(message || "").trim();

        if (!cleanMessage) {
            return;
        }

        debugMessages.set(String(key), {
            key: String(key),
            message: cleanMessage,
            isGood: isGood === true
        });

        renderDebugMessages();

    }

    function addAdminStatusChecks(good, bad) {

        const account = window.AccountStatus;

        if (!account || typeof account !== "object") {
            addEntry(
                good,
                "Admin state check skipped: account status is unavailable.",
                true
            );
            return;
        }

        const isSignedIn =
            account.isSignedIn === true;

        const isAdministrator =
            account.isanadmin === true;

        const adminModeEnabled =
            isSignedIn &&
            isAdministrator &&
            account.isadmin === true;

        addEntry(
            isSignedIn ? good : bad,
            `ACCOUNT STATUS: ${String(isSignedIn)}`,
            isSignedIn
        );

        addEntry(
            isAdministrator ? good : bad,
            `ADMINISTRATOR ACCOUNT: ${String(isAdministrator)}`,
            isAdministrator
        );

        addEntry(
            adminModeEnabled ? good : bad,
            `ADMIN MODE: ${adminModeEnabled ? "ON" : "OFF"}`,
            adminModeEnabled
        );

    }

    function handleProjectDebugMessage(event) {

        if (event.origin !== window.location.origin) {
            return;
        }

        if (
            !event.data ||
            event.data.type !== "project-debug-message"
        ) {
            return;
        }

        const slot = (
            window.ProjectSlotMaker?.getAll?.() || []
        ).find(item =>
            item.cardFrame?.contentWindow === event.source
        );

        if (!slot) {
            return;
        }

        addDebugMessage(
            event.data.message,
            event.data.isGood !== false,
            event.data.key || `project-card-${slot.cardNumber}`
        );

    }

    function refreshVisibleAnalysis() {

        const panel = document.getElementById("debugWindow");

        if (!panel || panel.hidden) {
            return;
        }

        analyze().catch(error => {
            console.error(
                "[PROJECT ANALYSIS] Admin status refresh failed:",
                error
            );
        });

    }

    function buildReport(data) {

        const good = [];
        const bad = [];

        addAdminStatusChecks(good, bad);

        addEntry(
            data.projectsFolderFound ? good : bad,
            data.projectsFolderFound
                ? "The projects directory was found."
                : "The projects directory could not be found.",
            data.projectsFolderFound
        );

        addEntry(
            data.files.length > 0 ? good : bad,
            `${data.files.length} project JSON file(s) found.`,
            data.files.length > 0
        );

        const validFolders =
            data.folders.filter(folder => folder.jsonCount > 0);

        const invalidFolders =
            data.folders.filter(folder => folder.jsonCount === 0);

        addEntry(
            invalidFolders.length === 0 ? good : bad,
            `${validFolders.length} project folder(s) contain JSON; ` +
                `${invalidFolders.length} folder(s) do not.`,
            invalidFolders.length === 0
        );

        invalidFolders.forEach(folder => {
            addEntry(
                bad,
                `${folder.name}: ${folder.status}.`,
                false
            );
        });

        const slotsMatchFiles =
            data.slots.length === data.files.length;

        addEntry(
            slotsMatchFiles ? good : bad,
            `${data.slots.length} card slot(s) created for ` +
                `${data.files.length} project file(s).`,
            slotsMatchFiles
        );

        data.slots.forEach(slot => {

            const cardTemplateLoaded =
                slot.cardFrame?.dataset.cardTemplateLoaded === "true";

            addEntry(
                cardTemplateLoaded ? good : bad,
                `Card ${slot.cardNumber}: ` +
                    `template ${cardTemplateLoaded ? "loaded" : "not loaded"}.`,
                cardTemplateLoaded
            );

            const cardLoaded =
                slot.cardFrame?.dataset.cardLoaded === "true";

            addEntry(
                cardLoaded ? good : bad,
                `Card ${slot.cardNumber}: ` +
                    `project data ${cardLoaded ? "loaded" : "not loaded"}.`,
                cardLoaded
            );

            let projectTitle = "";

            try {
                projectTitle =
                    slot.cardFrame.contentDocument
                        ?.querySelector('[data-project-field="projectTitle"]')
                        ?.textContent.trim() || "";
            } catch (error) {
                console.warn(
                    "[PROJECT ANALYSIS] Could not read card title:",
                    error
                );
            }

            addEntry(
                projectTitle ? good : bad,
                projectTitle
                    ? `Card ${slot.cardNumber}: title "${projectTitle}" is present.`
                    : `Card ${slot.cardNumber}: project title is missing.`,
                Boolean(projectTitle)
            );

            const debugLoaded =
                slot.debugFrame?.dataset.debugLoaded === "true";

            addEntry(
                debugLoaded ? good : bad,
                `Card ${slot.cardNumber}: debug information ` +
                    `${debugLoaded ? "loaded" : "not loaded"}.`,
                debugLoaded
            );

        });

        return {
            good,
            bad,
            validFolders: validFolders.length,
            invalidFolders: invalidFolders.length,
            files: data.files.length,
            cards: data.slots.length
        };

    }

    async function analyze() {

        if (window.ProjectDiagnosticsLoader) {
            await window.ProjectDiagnosticsLoader.load();
        }

        const panel = document.getElementById("debugWindow");
        const summary = document.getElementById("debugSummary");
        const status = document.getElementById("debugStatus");
        const goodList = document.getElementById("debugGoodList");
        const badList = document.getElementById("debugBadList");

        if (!panel || !summary || !status || !goodList || !badList) {
            throw new Error(
                "The diagnostics component is missing required elements."
            );
        }

        const report = buildReport(getProjectData());

        renderEntries(goodList, report.good, "good");
        renderEntries(badList, report.bad, "bad");
        renderDebugMessages();

        summary.textContent =
            `${report.good.length} checks passed, ` +
            `${report.bad.length} issue(s), ` +
            `${report.files} project file(s), ` +
            `${report.cards} card(s).`;

        status.textContent =
            report.bad.length === 0
                ? "Analysis complete — GOOD"
                : "Analysis complete — issues found";

        openWindow();

        return report;

    }

    function handleAnalyzeClick() {

        analyze().catch(error => {

            console.error(
                "[PROJECT ANALYSIS] Analysis failed:",
                error
            );

            const status =
                document.getElementById("debugStatus");

            if (status) {
                status.textContent =
                    "Analysis failed: " + error.message;
            }

        });

    }

    function initialize() {

        if (initialized) {
            return;
        }

        const button =
            document.getElementById("analyzeButton");

        if (!button) {
            console.error(
                "[PROJECT ANALYSIS] Analyze button not found."
            );

            return;
        }

        button.addEventListener(
            "click",
            handleAnalyzeClick
        );

        window.addEventListener(
            "projectDebugMessage",
            event => addDebugMessage(
                event.detail?.message,
                event.detail?.isGood,
                event.detail?.key
            )
        );

        window.addEventListener(
            "message",
            handleProjectDebugMessage
        );

        window.addEventListener(
            "accountStatusChanged",
            refreshVisibleAnalysis
        );

        window.addEventListener(
            "adminModeChanged",
            refreshVisibleAnalysis
        );

        window.addEventListener(
            "debugModeChanged",
            event => {

                if (event.detail?.enabled === true) {
                    handleAnalyzeClick();
                } else {
                    closeWindow();
                }

            }
        );

        initialized = true;

        if (window.DebugMode?.isEnabled?.() === true) {
            handleAnalyzeClick();
        }

    }

    function openWindow() {

        const panel = document.getElementById("debugWindow");
        const intro =
            document.getElementById("projectDiagnosticsIntro");

        if (panel) {
            panel.hidden = false;
        }

        if (intro) {
            intro.hidden = true;
        }

    }

    function closeWindow() {

        const panel = document.getElementById("debugWindow");
        const intro =
            document.getElementById("projectDiagnosticsIntro");

        if (panel) {
            panel.hidden = true;
        }

        if (intro) {
            intro.hidden = false;
        }

    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialize,
            { once: true }
        );

    } else {

        initialize();

    }

    return Object.freeze({
        initialize,
        analyze,
        openWindow,
        closeWindow,
        addDebugMessage
    });

})();
