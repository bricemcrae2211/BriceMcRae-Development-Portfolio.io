
"use strict";

(() => {

    const CARD_TEMPLATE = "../project-card/project-card.html";

    const elements = {
        container: document.getElementById("projectCardsContainer"),
        status: document.getElementById("projectLoadStatus"),
        jsonFound: document.getElementById("jsonFoundCount"),
        valid: document.getElementById("validProjectCount"),
        invalid: document.getElementById("invalidProjectCount"),
        count: document.getElementById("projectCount"),
        empty: document.getElementById("projectsEmpty"),
        error: document.getElementById("projectError")
    };

    let projectCards = [];
    let discoveredJSONFiles = [];
    let initializationStarted = false;
    let initializationCompleted = false;

    function normalizeURL(value) {
        if (typeof value !== "string" || !value.trim()) return "";

        try {
            const url = new URL(value.trim(), document.baseURI);
            url.hash = "";
            return url.href;
        } catch {
            return "";
        }
    }

    function getAccountStatus() {
        let account = null;

        try {
            account = window.top.AccountStatus || null;
        } catch (error) {
            console.warn("[MY PROJECTS] Could not access top account status.", error);
        }

        account ||= window.AccountStatus || null;

        return {
            isSignedIn: account?.isSignedIn === true,
            isanadmin: account?.isanadmin === true,
            isadmin: account?.isadmin === true
        };
    }

    function sendAccountStatus(card) {
        if (!card?.frame?.contentWindow) return;

        try {
            card.frame.contentWindow.postMessage({
                type: "project-account-status-update",
                accountStatus: getAccountStatus()
            }, window.location.origin);
        } catch (error) {
            console.warn(
                "[MY PROJECTS] Account status update failed:",
                card.cardNumber,
                error
            );
        }
    }

    function broadcastAccountStatus() {
        projectCards.forEach(sendAccountStatus);
    }

    function connectAccountListeners() {
        const targets = new Set([
            window,
            window.parent,
            window.top
        ]);

        targets.forEach(target => {
            if (!target) return;

            target.addEventListener("accountStatusChanged", broadcastAccountStatus);
            target.addEventListener("adminModeChanged", broadcastAccountStatus);
        });
    }

    function setStatus(message) {
        if (elements.status) {
            elements.status.textContent = message;
        }
    }

    function displayError(message) {
        console.error("[MY PROJECTS]", message);
        setStatus("Project loading failed: " + message);

        if (elements.error) {
            elements.error.textContent = message;
            elements.error.hidden = false;
        }
    }

    function waitForProjectSlots() {
        return new Promise((resolve, reject) => {
            let timeout;

            function getSlots() {
                if (
                    window.ProjectSlotsReady !== true ||
                    !window.ProjectSlotMaker ||
                    typeof window.ProjectSlotMaker.getAll !== "function"
                ) {
                    return null;
                }

                const slots = window.ProjectSlotMaker.getAll();
                return Array.isArray(slots) ? slots : null;
            }

            function cleanup() {
                window.removeEventListener("projectSlotsCreated", check);
                if (timeout !== undefined) {
                    clearTimeout(timeout);
                }
            }

            function check() {
                const slots = getSlots();
                if (!slots) return;

                cleanup();
                resolve(slots);
            }

            check();

            if (getSlots()) return;

            window.addEventListener("projectSlotsCreated", check);

            timeout = setTimeout(() => {
                cleanup();
                reject(new Error("Timed out waiting for existing project slots."));
            }, 120000);
        });
    }

    function readDiscoveryResults() {
        const loader = window.ProjectLoader;

        if (
            !loader ||
            typeof loader.getDiscoveredProjectFiles !== "function" ||
            typeof loader.getDiscoveredFolders !== "function" ||
            typeof loader.isScanCompleted !== "function"
        ) {
            throw new Error("ProjectLoader is missing required methods.");
        }

        if (loader.isScanCompleted() !== true) {
            throw new Error("Project discovery has not completed.");
        }

        const jsonFiles = loader.getDiscoveredProjectFiles();
        const folders = loader.getDiscoveredFolders();

        if (!Array.isArray(jsonFiles) || !Array.isArray(folders)) {
            throw new Error("ProjectLoader returned invalid discovery results.");
        }

        return { jsonFiles, folders };
    }

    function findDiscoveredJSONFile(projectPath) {
        const targetURL = normalizeURL(projectPath);
        if (!targetURL) return null;

        const matches = discoveredJSONFiles.filter(file =>
            normalizeURL(file.url) === targetURL
        );

        if (matches.length !== 1) {
            console.error("[MY PROJECTS] JSON URL verification failed:", {
                requestedURL: targetURL,
                matchesFound: matches.length
            });

            return null;
        }

        return matches[0];
    }

    function updateStatistics(jsonFiles, folders) {
        const valid = folders.filter(folder => folder.jsonCount > 0);
        const invalid = folders.filter(folder => folder.jsonCount === 0);

        if (elements.jsonFound) {
            elements.jsonFound.textContent = String(jsonFiles.length);
        }

        if (elements.valid) {
            elements.valid.textContent = String(valid.length);
        }

        if (elements.invalid) {
            elements.invalid.textContent = String(invalid.length);
        }
    }

    function connectToExistingSlots(slots) {
        projectCards = [];

        const seenURLs = new Set();

        slots.forEach((slot, index) => {
            const frame = slot?.cardFrame;
            const cardContainer = slot?.cardContainer;

            if (
                !frame ||
                !cardContainer ||
                !frame.classList.contains("projectCardSlot") ||
                frame.parentElement !== cardContainer
            ) {
                console.error("[MY PROJECTS] Invalid existing card slot:", slot);
                return;
            }

            const projectPath = normalizeURL(
                slot.projectPath ||
                slot.jsonFile?.url ||
                frame.dataset.projectPath
            );

            if (!projectPath) {
                console.error("[MY PROJECTS] Card has no JSON URL:", slot);
                return;
            }

            const discoveredFile = findDiscoveredJSONFile(projectPath);

            if (!discoveredFile) {
                console.error("[MY PROJECTS] Card URL was not verified:", projectPath);
                return;
            }

            if (seenURLs.has(projectPath)) {
                console.error("[MY PROJECTS] Duplicate JSON URL:", projectPath);
                return;
            }

            seenURLs.add(projectPath);

            frame.dataset.projectPath = projectPath;
            frame.dataset.jsonPath = projectPath;
            frame.dataset.projectFilename =
                discoveredFile.filename || "";

            projectCards.push({
                cardNumber: Number(slot.cardNumber) || index + 1,
                projectPath,
                filename: discoveredFile.filename || "",
                folder: discoveredFile.folder,
                projectGroup: slot.projectGroup,
                cardContainer,
                frame,
                debugContainer: slot.debugContainer,
                debugFrame: slot.debugFrame
            });
        });

        window.ProjectCards = projectCards;
        window.ProjectCardsReady = false;

        return projectCards;
    }

    function fillCard(card) {
        const frame = card.frame;

        if (
            frame.dataset.cardTemplateLoading === "true" ||
            frame.dataset.cardTemplateLoaded === "true"
        ) {
            return true;
        }

        frame.dataset.projectPath = card.projectPath;
        frame.dataset.jsonPath = card.projectPath;
        frame.dataset.projectFilename = card.filename;
        frame.dataset.cardNumber = String(card.cardNumber);

        frame.dataset.cardTemplateLoading = "true";
        frame.dataset.cardTemplateLoaded = "false";

        frame.addEventListener("load", () => {
            if (frame.dataset.cardTemplateLoading !== "true") return;

            frame.dataset.cardTemplateLoading = "false";
            frame.dataset.cardTemplateLoaded = "true";

            sendAccountStatus(card);

            console.log("[MY PROJECTS] Card template loaded:", {
                cardNumber: card.cardNumber,
                jsonURL: card.projectPath
            });
        });

        frame.src = CARD_TEMPLATE;

        return true;
    }

    function notifyDebugLoader() {
        const debugSlots = projectCards
            .map(card => card.debugFrame)
            .filter(Boolean);

        window.dispatchEvent(new CustomEvent("projectDebugSlotsCreated", {
            detail: {
                slots: debugSlots,
                cards: projectCards,
                totalSlots: debugSlots.length,
                totalProjects: projectCards.length
            }
        }));
    }

    async function loadProjectCards() {
        if (!elements.container) {
            throw new Error("projectCardsContainer was not found.");
        }

        projectCards = [];
        discoveredJSONFiles = [];

        window.ProjectCards = [];
        window.ProjectCardsReady = false;

        if (elements.empty) elements.empty.hidden = true;

        if (elements.error) {
            elements.error.hidden = true;
            elements.error.textContent = "";
        }

        setStatus("Waiting for existing project slots...");

        const slots = await waitForProjectSlots();
        const discovery = readDiscoveryResults();

        discoveredJSONFiles = discovery.jsonFiles;

        updateStatistics(discovery.jsonFiles, discovery.folders);

        connectToExistingSlots(slots);

        if (projectCards.length === 0) {
            if (elements.empty) elements.empty.hidden = false;
            if (elements.count) elements.count.textContent = "0 Projects";

            setStatus("No verified project JSON URLs matched the existing card slots.");

            window.ProjectCardsReady = true;
            initializationCompleted = true;

            notifyDebugLoader();

            return [];
        }

        setStatus("Loading project card templates...");

        let loadedCount = 0;

        projectCards.forEach(card => {
            if (fillCard(card)) loadedCount++;
        });

        notifyDebugLoader();

        window.ProjectCards = projectCards;
        window.ProjectCardsReady = true;

        broadcastAccountStatus();

        if (elements.count) {
            elements.count.textContent =
                `${projectCards.length} ${projectCards.length === 1 ? "Project" : "Projects"}`;
        }

        if (elements.empty) {
            elements.empty.hidden = projectCards.length > 0;
        }

        setStatus(
            `Found ${discovery.jsonFiles.length} JSON files. ` +
            `Connected ${projectCards.length} existing card slots. ` +
            `Loaded ${loadedCount} card templates.`
        );

        window.dispatchEvent(new CustomEvent("projectCardsCreated", {
            detail: {
                cards: projectCards,
                slots,
                debugSlots: projectCards.map(card => card.debugFrame),
                jsonFilesFound: discovery.jsonFiles.length,
                cardsConnected: projectCards.length,
                cardTemplatesLoaded: loadedCount
            }
        }));

        console.log("[MY PROJECTS] Card loading complete:", {
            discoveredJSONFiles: discovery.jsonFiles.length,
            existingSlots: slots.length,
            connectedCards: projectCards.length,
            templatesLoaded: loadedCount
        });

        initializationCompleted = true;

        return projectCards;
    }

    async function initialize() {
        if (initializationStarted) return;

        initializationStarted = true;

        try {
            await loadProjectCards();
        } catch (error) {
            displayError(error.message);
            window.ProjectCardsReady = false;
        }
    }

    connectAccountListeners();

    window.MyProjectsLoader = Object.freeze({
        getCards: () => projectCards.slice(),
        isReady: () => initializationCompleted,
        getTotalProjects: () => projectCards.length,
        getDiscoveredJSONFiles: () => discoveredJSONFiles.slice()
    });

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initialize, { once: true });
    } else {
        initialize();
    }

})();
