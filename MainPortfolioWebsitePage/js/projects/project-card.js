
"use strict";

/* =========================================================
   MY PROJECTS — EXISTING SLOT CARD FILLER

   RESPONSIBILITIES:
   01. Wait for project-slot-maker.js.
   02. Read completed results from project-loader.js.
   03. Load project information.
   04. Match information to existing slots.
   05. Load project-card.html into existing card iframes.
   06. Send project information to cards.
   07. Handle project-data requests.
   08. Broadcast account status.
   09. Notify the separate debug loader.

   DOES NOT:
   - Start or control project discovery.
   - Create project groups or containers.
   - Create card or debug iframes.
   - Load debug HTML.
   - Resize iframes.
========================================================= */

(() => {

    /* =====================================================
       SETTINGS
    ===================================================== */

    const CARD_TEMPLATE =
        "../project-card/project-card.html";

    const STORAGE_KEY =
        "projectInformationPageCache";

    /* =====================================================
       PAGE ELEMENTS
    ===================================================== */

    const container =
        document.getElementById("projectCardsContainer");

    const status =
        document.getElementById("projectLoadStatus");

    const jsonFoundCount =
        document.getElementById("jsonFoundCount");

    const validProjectCount =
        document.getElementById("validProjectCount");

    const invalidProjectCount =
        document.getElementById("invalidProjectCount");

    const projectCount =
        document.getElementById("projectCount");

    const emptyMessage =
        document.getElementById("projectsEmpty");

    const errorMessage =
        document.getElementById("projectError");

    /* =====================================================
       STATE
    ===================================================== */

    let projectCards = [];
    let projectRecords = [];
    let totalProjects = 0;
    let informationReady = false;

    /* =====================================================
       ACCOUNT STATUS
    ===================================================== */

    function getAccountStatus() {

        let account = null;

        try {
            account = window.top.AccountStatus || null;
        } catch (error) {
            console.warn(
                "[MY PROJECTS] Could not access top account status.",
                error
            );
        }

        account ||= window.AccountStatus || null;

        return {
            isSignedIn: account?.isSignedIn === true,
            isanadmin: account?.isanadmin === true,
            isadmin: account?.isadmin === true
        };
    }

    function sendAccountStatus(card) {

        if (!card?.frame?.contentWindow) {
            return false;
        }

        card.frame.contentWindow.postMessage({
            type: "project-account-status-update",
            accountStatus: getAccountStatus()
        }, window.location.origin);

        return true;
    }

    function broadcastAccountStatus() {

        let sent = 0;

        projectCards.forEach(card => {
            if (sendAccountStatus(card)) {
                sent++;
            }
        });

        console.log(
            "[MY PROJECTS] Account status broadcast:",
            {
                cardsUpdated: sent,
                totalCards: projectCards.length,
                accountStatus: getAccountStatus()
            }
        );
    }

    function connectAccountListeners() {

        const connected = new Set();

        [
            window,
            window.parent,
            window.top
        ].forEach(target => {

            if (!target || connected.has(target)) {
                return;
            }

            connected.add(target);

            target.addEventListener(
                "accountStatusChanged",
                broadcastAccountStatus
            );

            target.addEventListener(
                "adminModeChanged",
                broadcastAccountStatus
            );
        });
    }

    connectAccountListeners();

    /* =====================================================
       PATH HELPERS
    ===================================================== */

    function normalizePath(value) {

        return String(value || "")
            .replace(/\\/g, "/")
            .split("?")[0]
            .split("#")[0]
            .replace(/\/+/g, "/")
            .replace(/\/$/, "")
            .toLowerCase();
    }

    function getFilename(value) {

        return normalizePath(value)
            .split("/")
            .pop() || "";
    }

    /* =====================================================
       WAIT FOR EXISTING PROJECT SLOTS

       The slot maker owns slot creation.
       This script only waits for its finished slots.
    ===================================================== */

    function waitForProjectSlots() {

        return new Promise((resolve, reject) => {

            function getSlots() {

                if (
                    window.ProjectSlotsReady !== true ||
                    !window.ProjectSlotMaker ||
                    typeof window.ProjectSlotMaker.getAll !== "function"
                ) {
                    return null;
                }

                const slots =
                    window.ProjectSlotMaker.getAll();

                return Array.isArray(slots)
                    ? slots
                    : null;
            }

            function finish() {

                const slots = getSlots();

                if (!slots) {
                    return false;
                }

                window.removeEventListener(
                    "projectSlotsCreated",
                    handleSlotsCreated
                );

                resolve(slots);

                return true;
            }

            function handleSlotsCreated() {
                finish();
            }

            if (finish()) {
                return;
            }

            window.addEventListener(
                "projectSlotsCreated",
                handleSlotsCreated
            );

            /* Check again in case slots were created
               immediately before the listener was added. */

            if (finish()) {
                return;
            }

            /* Fail if the slot maker is missing entirely. */

            if (
                window.ProjectSlotMaker &&
                typeof window.ProjectSlotMaker.getAll !== "function"
            ) {

                window.removeEventListener(
                    "projectSlotsCreated",
                    handleSlotsCreated
                );

                reject(new Error(
                    "ProjectSlotMaker.getAll() is unavailable."
                ));
            }

        });
    }

    /* =====================================================
       READ PROJECT INFORMATION
    ===================================================== */

    function getInformationRecords(value) {

        if (Array.isArray(value)) {
            return value;
        }

        if (Array.isArray(value?.information)) {
            return value.information;
        }

        if (Array.isArray(value?.results)) {
            return value.results;
        }

        return [];
    }

    function readStoredInformation() {

        if (
            window.ProjectInformationLoader &&
            typeof window.ProjectInformationLoader.getStoredInformation === "function"
        ) {

            try {

                const records = getInformationRecords(
                    window.ProjectInformationLoader.getStoredInformation()
                );

                if (records.length) {
                    return records;
                }

            } catch (error) {

                console.warn(
                    "[MY PROJECTS] Could not read information loader cache:",
                    error
                );
            }
        }

        try {

            const stored =
                localStorage.getItem(STORAGE_KEY);

            return stored
                ? getInformationRecords(JSON.parse(stored))
                : [];

        } catch (error) {

            console.error(
                "[MY PROJECTS] Could not read local storage:",
                error
            );

            return [];
        }
    }

    async function loadProjectInformation() {

        let records = readStoredInformation();

        if (records.length) {
            return records;
        }

        const loader =
            window.ProjectInformationLoader;

        if (!loader || typeof loader.loadAll !== "function") {

            throw new Error(
                "ProjectInformationLoader.loadAll() is unavailable."
            );
        }

        await loader.loadAll();

        records = readStoredInformation();

        if (!records.length) {

            throw new Error(
                "No project information records were found."
            );
        }

        return records;
    }

    /* =====================================================
       MATCH PROJECT INFORMATION TO JSON FILE
    ===================================================== */

    function findProjectRecord(projectPath) {

        const targetPath =
            normalizePath(projectPath);

        const targetFilename =
            getFilename(projectPath);

        return projectRecords.find(record => {

            const recordPath =
                record.url ||
                record.path ||
                record.projectPath;

            return normalizePath(recordPath) === targetPath;

        }) || projectRecords.find(record => {

            const recordFilename =
                record.filename ||
                record.url ||
                record.path;

            return getFilename(recordFilename) === targetFilename;

        }) || null;
    }

    function getProjectJSON(record) {

        if (!record || record.success !== true) {
            return null;
        }

        let project = record.information;

        if (
            project?.project &&
            typeof project.project === "object"
        ) {
            project = project.project;
        }

        if (
            !project ||
            typeof project !== "object" ||
            Array.isArray(project)
        ) {
            return null;
        }

        return project;
    }

    /* =====================================================
       SEND PROJECT INFORMATION TO EXISTING CARD
    ===================================================== */

    function sendProjectToCard(card) {

        if (!informationReady || !card?.frame?.contentWindow) {
            return false;
        }

        const record =
            findProjectRecord(card.projectPath);

        const project =
            getProjectJSON(record);

        if (!project) {

            console.error(
                "[MY PROJECTS] Project information not found:",
                card.projectPath
            );

            return false;
        }

        card.record = record;
        card.project = project;

        card.frame.contentWindow.postMessage({

            type: "load-project-data",

            project,
            information: project,

            filename: card.filename,
            jsonFile: card.filename,

            projectPath: card.projectPath,
            url: record.url || card.projectPath,

            cardNumber: card.cardNumber,
            gridPosition: card.cardNumber,

            totalProjects

        }, window.location.origin);

        card.frame.dataset.filled = "true";
        card.frame.dataset.cardLoaded = "true";

        card.cardContainer.dataset.filled = "true";
        card.cardContainer.dataset.cardLoaded = "true";

        if (
            window.ProjectSlotMaker &&
            typeof window.ProjectSlotMaker.markCardFilled === "function"
        ) {
            window.ProjectSlotMaker.markCardFilled(
                card.cardNumber
            );
        }

        return true;
    }

    /* =====================================================
       CONNECT TO EXISTING SLOTS

       References existing elements only.
       Does not create or resize anything.
    ===================================================== */

    function connectToExistingSlots(slots) {

        projectCards = [];

        slots.forEach((slot, index) => {

            const frame = slot?.cardFrame;
            const cardContainer = slot?.cardContainer;

            if (!frame || !cardContainer) {

                console.error(
                    "[MY PROJECTS] Invalid existing card slot:",
                    slot
                );

                return;
            }

            if (
                !frame.classList.contains("projectCardSlot") ||
                frame.parentElement !== cardContainer
            ) {

                console.error(
                    "[MY PROJECTS] Existing card slot structure is invalid:",
                    slot
                );

                return;
            }

            const jsonFile =
                slot.jsonFile || {};

            const projectPath =
                slot.projectPath ||
                jsonFile.url ||
                frame.dataset.projectPath;

            if (!projectPath) {

                console.error(
                    "[MY PROJECTS] Existing slot has no project path:",
                    slot
                );

                return;
            }

            const card = {

                cardNumber:
                    Number(slot.cardNumber) || index + 1,

                projectPath,

                filename:
                    slot.filename ||
                    jsonFile.filename ||
                    frame.dataset.projectFilename ||
                    getFilename(projectPath),

                folder:
                    jsonFile.folder,

                projectGroup:
                    slot.projectGroup,

                cardContainer,
                frame,

                debugContainer:
                    slot.debugContainer,

                debugFrame:
                    slot.debugFrame,

                record: null,
                project: null

            };

            projectCards.push(card);

        });

        totalProjects = projectCards.length;

        window.ProjectCards = projectCards;
        window.ProjectCardsReady = false;

        console.log(
            "[MY PROJECTS] Connected to existing slots:",
            {
                slotsReceived: slots.length,
                cardSlotsConnected: projectCards.length,
                newSlotsCreated: 0
            }
        );

        return projectCards;
    }

    /* =====================================================
       LOAD CARD TEMPLATE INTO EXISTING IFRAMES
    ===================================================== */

    function fillCard(card) {

        const frame = card?.frame;

        if (!frame) {
            return false;
        }

        if (
            frame.dataset.cardTemplateLoading === "true" ||
            frame.dataset.cardTemplateLoaded === "true"
        ) {
            return true;
        }

        frame.dataset.filled = "false";
        frame.dataset.cardLoaded = "false";

        card.cardContainer.dataset.filled = "false";
        card.cardContainer.dataset.cardLoaded = "false";

        frame.addEventListener("load", () => {

            if (frame.dataset.cardTemplateLoading !== "true") {
                return;
            }

            frame.dataset.cardTemplateLoading = "false";
            frame.dataset.cardTemplateLoaded = "true";

            console.log(
                "[MY PROJECTS] Card template loaded:",
                card.cardNumber
            );

            sendProjectToCard(card);
            sendAccountStatus(card);

        });

        frame.dataset.cardTemplateLoading = "true";

        /* Uses the existing iframe created by the slot maker. */

        frame.src = CARD_TEMPLATE;

        return true;
    }

    function fillAllCards() {

        let loaded = 0;

        projectCards.forEach(card => {

            if (fillCard(card)) {
                loaded++;
            }
        });

        return loaded;
    }

    /* =====================================================
       HANDLE PROJECT DATA REQUESTS FROM CARDS
    ===================================================== */

    function findRequestedCard(projectPath) {

        const targetPath =
            normalizePath(projectPath);

        const targetFilename =
            getFilename(projectPath);

        return projectCards.find(card => {

            return normalizePath(card.projectPath) === targetPath;

        }) || projectCards.find(card => {

            return getFilename(card.projectPath) === targetFilename;

        }) || null;
    }

    function handleProjectDataRequest(event, message) {

        const card =
            findRequestedCard(message.projectPath);

        let project =
            card?.project;

        if (!project && card) {

            sendProjectToCard(card);
            project = card.project;

        }

        if (!card || !project) {

            event.source.postMessage({

                type: "project-card-project-data",

                requestId: message.requestId,

                error: "Project information has not loaded.",

                projectPath: message.projectPath

            }, event.origin);

            return;
        }

        event.source.postMessage({

            type: "project-card-project-data",

            requestId: message.requestId,

            project,

            filename: card.filename,
            projectPath: card.projectPath,

            url: card.record?.url || card.projectPath,

            button: message.button || null,
            card: message.card || null,

            totalProjects

        }, event.origin);
    }

    window.addEventListener("message", event => {

        if (event.origin !== window.location.origin) {
            return;
        }

        const message = event.data;

        if (
            message?.type === "project-card-request-project-data"
        ) {
            handleProjectDataRequest(event, message);
        }
    });

    /* =====================================================
       UPDATE PROJECT STATISTICS
    ===================================================== */

    function updateStatistics(jsonFiles, folders) {

        const validFolders =
            folders.filter(folder => folder.jsonCount > 0);

        const invalidFolders =
            folders.filter(folder => folder.jsonCount === 0);

        if (jsonFoundCount) {
            jsonFoundCount.textContent = String(jsonFiles.length);
        }

        if (validProjectCount) {
            validProjectCount.textContent = String(validFolders.length);
        }

        if (invalidProjectCount) {
            invalidProjectCount.textContent = String(invalidFolders.length);
        }
    }

    /* =====================================================
       NOTIFY SEPARATE DEBUG LOADER

       This script does not load or modify debug iframes.
    ===================================================== */

    function notifyDebugLoader() {

        const debugSlots = projectCards
            .map(card => card.debugFrame)
            .filter(Boolean);

        window.dispatchEvent(
            new CustomEvent("projectDebugSlotsCreated", {

                detail: {

                    slots: debugSlots,
                    cards: projectCards,

                    totalSlots: debugSlots.length,
                    totalProjects

                }
            })
        );

        console.log(
            "[MY PROJECTS] Debug slots reported:",
            debugSlots.length
        );
    }

    /* =====================================================
       MAIN LOADING PROCESS
    ===================================================== */

    async function loadProjectCards() {

        if (!container) {
            throw new Error(
                "projectCardsContainer was not found."
            );
        }

        const loader = window.ProjectLoader;

        if (!loader) {
            throw new Error(
                "ProjectLoader is unavailable. Load project-loader.js first."
            );
        }

        /* Reset state. */

        projectCards = [];
        projectRecords = [];
        totalProjects = 0;
        informationReady = false;

        window.ProjectCards = [];
        window.ProjectCardsReady = false;

        if (emptyMessage) {
            emptyMessage.hidden = true;
        }

        if (errorMessage) {
            errorMessage.hidden = true;
            errorMessage.textContent = "";
        }

        if (status) {
            status.textContent = "Waiting for existing project slots...";
        }

        /* 01. Wait for slot maker. */

        const slots =
            await waitForProjectSlots();

        /* 02. Read the scanner's completed results.
              This does NOT start discovery. */

        if (
            typeof loader.getDiscoveredProjectFiles !== "function" ||
            typeof loader.getDiscoveredFolders !== "function"
        ) {
            throw new Error(
                "ProjectLoader is missing its read-only discovery methods."
            );
        }

        if (
            typeof loader.isScanCompleted === "function" &&
            loader.isScanCompleted() !== true
        ) {
            throw new Error(
                "Project discovery has not completed."
            );
        }

        const jsonFiles =
            loader.getDiscoveredProjectFiles();

        const folders =
            loader.getDiscoveredFolders();

        if (
            !Array.isArray(jsonFiles) ||
            !Array.isArray(folders)
        ) {
            throw new Error(
                "ProjectLoader returned invalid discovery results."
            );
        }

        updateStatistics(jsonFiles, folders);

        /* 03. Handle empty results. */

        if (!jsonFiles.length || !slots.length) {

            if (emptyMessage) {
                emptyMessage.hidden = false;
            }

            if (projectCount) {
                projectCount.textContent = "0 Projects";
            }

            if (status) {
                status.textContent = "No existing project slots were found.";
            }

            window.ProjectCardsReady = true;

            return [];
        }

        /* 04. Load project information. */

        if (status) {
            status.textContent = "Loading project information...";
        }

        projectRecords =
            await loadProjectInformation();

        /* 05. Connect existing card slots. */

        connectToExistingSlots(slots);

        informationReady = true;

        /* 06. Fill existing card iframes. */

        fillAllCards();

        /* 07. Notify separate debug loader. */

        notifyDebugLoader();

        /* 08. Publish card references. */

        window.ProjectCards = projectCards;
        window.ProjectCardsReady = true;

        /* 09. Send account status. */

        broadcastAccountStatus();

        /* 10. Update project count. */

        if (projectCount) {

            projectCount.textContent =
                `${projectCards.length} ${
                    projectCards.length === 1 ? "Project" : "Projects"
                }`;
        }

        if (emptyMessage) {
            emptyMessage.hidden = projectCards.length > 0;
        }

        /* 11. Count matched information records. */

        const matchedCount =
            projectCards.filter(card => {

                return getProjectJSON(
                    findProjectRecord(card.projectPath)
                ) !== null;

            }).length;

        if (status) {

            status.textContent =
                `Found ${jsonFiles.length} JSON files. ` +
                `Connected to ${projectCards.length} existing card slots. ` +
                `Matched information for ${matchedCount} projects.`;
        }

        /* 12. Report slot ownership. */

        console.log(
            "[MY PROJECTS] SLOT OWNERSHIP:",
            {
                discoveredJSONFiles: jsonFiles.length,
                existingSlotsReceived: slots.length,
                existingCardSlotsConnected: projectCards.length,
                existingDebugSlots: projectCards.filter(card => card.debugFrame).length,
                newGroupsCreated: 0,
                newContainersCreated: 0,
                newIframesCreated: 0,
                discoveryStartedByThisScript: false,
                iframeResizingPerformed: false
            }
        );

        /* 13. Notify other project scripts. */

        window.dispatchEvent(
            new CustomEvent("projectCardsCreated", {

                detail: {

                    cards: projectCards,
                    slots,

                    debugSlots:
                        projectCards.map(card => card.debugFrame),

                    jsonFilesFound: jsonFiles.length,
                    cardsConnected: projectCards.length,

                    informationRecordsFound: projectRecords.length,
                    cardsWithInformation: matchedCount,

                    newSlotsCreated: 0
                }
            })
        );

        return projectCards;
    }

    /* =====================================================
       INITIALIZE
    ===================================================== */

    async function initialize() {

        try {

            await loadProjectCards();

        } catch (error) {

            console.error(
                "[MY PROJECTS] Project loading failed:",
                error
            );

            if (status) {
                status.textContent =
                    "Project loading failed: " + error.message;
            }

            if (errorMessage) {
                errorMessage.textContent = error.message;
                errorMessage.hidden = false;
            }

            window.ProjectCardsReady = false;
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

})();
