
"use strict";

/* =========================================================
   MY PROJECTS — EXISTING SLOT CARD FILLER

   RESPONSIBILITIES:
   01. Wait for project-slot-maker.js to create the slots.
   02. Discover the existing project JSON files.
   03. Load project information.
   04. Match project information to existing slots.
   05. Load project-card.html into each EXISTING card iframe.
   06. Send project information to the loaded cards.
   07. Handle project data requests from cards.
   08. Handle account status communication.
   09. Mark successfully filled card slots.
   10. Preserve compatibility with the separate card resizer.

   DOES NOT:
   - Create project groups.
   - Create card containers.
   - Create card iframes.
   - Create debug containers.
   - Create debug iframes.
   - Load debug HTML.
   - Resize card iframes.

   SLOT OWNERSHIP:

   project-slot-maker.js:
       Creates all project and debug slots.

   my-projects.js:
       Fills existing project card slots.

   project-debug-card-loader.js:
       Fills existing debug slots.

   project-card-resizer.js:
       Resizes existing card iframes.

   EXISTING STRUCTURE:

   projectGroup
       |
       |-- projectCardContainer
       |       |
       |       |-- iframe.projectCardSlot
       |
       |-- projectDebugContainer
               |
               |-- iframe.projectDebugSlot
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
       PAGE REFERENCES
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

    let projectRecords = [];

    let projectCards = [];

    let informationReady = false;

    let totalProjects = 0;

    let slotsReady = false;

    /* =====================================================
       ACCOUNT STATUS
    ===================================================== */

    function getAccountStatus() {

        let account = null;

        try {

            account =
                window.top.AccountStatus || null;

        } catch (error) {

            console.error(
                "[MY PROJECTS] Cannot access account singleton:",
                error
            );

        }

        if (!account) {

            account =
                window.AccountStatus || null;

        }

        return {

            isSignedIn:
                account?.isSignedIn === true,

            isanadmin:
                account?.isanadmin === true,

            isadmin:
                account?.isadmin === true

        };

    }

    /* =====================================================
       BROADCAST ACCOUNT STATUS TO ALL FILLED CARDS
    ===================================================== */

    function broadcastAccountStatusToCards() {

        const accountStatus =
            getAccountStatus();

        const message = {

            type: "project-account-status-update",

            accountStatus

        };

        let sent = 0;

        projectCards.forEach(card => {

            if (!card.frame?.contentWindow) {
                return;
            }

            card.frame.contentWindow.postMessage(
                message,
                window.location.origin
            );

            sent++;

        });

        console.log(
            "[MY PROJECTS] ACCOUNT STATUS BROADCAST:",
            {
                accountStatus,
                cardsUpdated: sent,
                totalCards: projectCards.length
            }
        );

    }

    /* =====================================================
       ACCOUNT STATUS LISTENERS
    ===================================================== */

    function connectAccountStatusListeners() {

        const eventNames = [

            "accountStatusChanged",
            "adminModeChanged"

        ];

        const connectedWindows = new Set();

        function connect(targetWindow) {

            if (
                !targetWindow ||
                connectedWindows.has(targetWindow)
            ) {
                return;
            }

            connectedWindows.add(targetWindow);

            eventNames.forEach(eventName => {

                targetWindow.addEventListener(
                    eventName,
                    broadcastAccountStatusToCards
                );

            });

        }

        connect(window);
        connect(window.parent);
        connect(window.top);

        console.log(
            "[MY PROJECTS] ACCOUNT LISTENERS CONNECTED."
        );

    }

    connectAccountStatusListeners();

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

       IMPORTANT:

       This script does not create slots.

       It waits for project-slot-maker.js to finish
       creating the existing slots.

       It uses:
           window.ProjectSlotMaker.getAll()

       It listens for:
           projectSlotsCreated
    ===================================================== */

    function waitForProjectSlots() {

        return new Promise((resolve, reject) => {

            function getExistingSlots() {

                if (
                    !window.ProjectSlotMaker ||
                    typeof window.ProjectSlotMaker.getAll !== "function"
                ) {

                    return null;

                }

                if (window.ProjectSlotsReady !== true) {
                    return null;
                }

                const slots =
                    window.ProjectSlotMaker.getAll();

                if (!Array.isArray(slots)) {
                    return null;
                }

                return slots;

            }

            /* =====================================
               SLOTS MAY ALREADY EXIST
            ====================================== */

            const existingSlots =
                getExistingSlots();

            if (existingSlots) {

                slotsReady = true;

                resolve(existingSlots);

                return;

            }

            /* =====================================
               WAIT FOR SLOT MAKER EVENT
            ====================================== */

            function handleSlotsCreated(event) {

                const slots =
                    getExistingSlots();

                if (!slots) {

                    console.error(
                        "[MY PROJECTS] Slot event received, " +
                        "but ProjectSlotMaker is not ready.",
                        event.detail
                    );

                    return;

                }

                window.removeEventListener(
                    "projectSlotsCreated",
                    handleSlotsCreated
                );

                slotsReady = true;

                resolve(slots);

            }

            window.addEventListener(
                "projectSlotsCreated",
                handleSlotsCreated
            );

            /* =====================================
               CHECK AGAIN AFTER LISTENER CREATION

               Prevents missing an event between
               the initial check and listener setup.
            ====================================== */

            const slotsAfterListener =
                getExistingSlots();

            if (slotsAfterListener) {

                window.removeEventListener(
                    "projectSlotsCreated",
                    handleSlotsCreated
                );

                slotsReady = true;

                resolve(slotsAfterListener);

                return;

            }

            /* =====================================
               SLOT MAKER AVAILABILITY CHECK
            ====================================== */

            if (
                !window.ProjectSlotMaker ||
                typeof window.ProjectSlotMaker.getAll !== "function"
            ) {

                window.removeEventListener(
                    "projectSlotsCreated",
                    handleSlotsCreated
                );

                reject(
                    new Error(
                        "ProjectSlotMaker is unavailable. " +
                        "Load project-slot-maker.js."
                    )
                );

            }

        });

    }

    /* =====================================================
       INFORMATION RECORDS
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

    /* =====================================================
       READ STORED INFORMATION
    ===================================================== */

    function readStoredInformation() {

        if (
            window.ProjectInformationLoader &&
            typeof window.ProjectInformationLoader.getStoredInformation === "function"
        ) {

            try {

                const result =
                    window.ProjectInformationLoader.getStoredInformation();

                const records =
                    getInformationRecords(result);

                if (records.length > 0) {
                    return records;
                }

            } catch (error) {

                console.warn(
                    "[MY PROJECTS] Information cache read failed:",
                    error
                );

            }

        }

        try {

            const stored =
                localStorage.getItem(STORAGE_KEY);

            if (!stored) {
                return [];
            }

            return getInformationRecords(
                JSON.parse(stored)
            );

        } catch (error) {

            console.error(
                "[MY PROJECTS] Local storage read failed:",
                error
            );

            return [];

        }

    }

    /* =====================================================
       LOAD PROJECT INFORMATION
    ===================================================== */

    async function loadProjectInformation() {

        let records =
            readStoredInformation();

        if (records.length > 0) {
            return records;
        }

        if (!window.ProjectInformationLoader) {

            throw new Error(
                "ProjectInformationLoader is unavailable. " +
                "Load project-information-loader.js."
            );

        }

        if (
            typeof window.ProjectInformationLoader.loadAll !== "function"
        ) {

            throw new Error(
                "ProjectInformationLoader.loadAll() is unavailable."
            );

        }

        await window.ProjectInformationLoader.loadAll();

        records =
            readStoredInformation();

        if (records.length === 0) {

            throw new Error(
                "No project information records were found."
            );

        }

        return records;

    }

    /* =====================================================
       MATCH PROJECT INFORMATION
    ===================================================== */

    function findProjectRecord(jsonFile) {

        const targetPath =
            normalizePath(jsonFile.url);

        const targetFilename =
            getFilename(jsonFile.url);

        let record = projectRecords.find(item => {

            return normalizePath(
                item.url ||
                item.path ||
                item.projectPath
            ) === targetPath;

        });

        if (record) {
            return record;
        }

        record = projectRecords.find(item => {

            return getFilename(
                item.filename ||
                item.url ||
                item.path
            ) === targetFilename;

        });

        return record || null;

    }

    /* =====================================================
       GET PROJECT JSON
    ===================================================== */

    function getProjectJSON(record) {

        if (!record || record.success !== true) {
            return null;
        }

        let information =
            record.information;

        if (
            information?.project &&
            typeof information.project === "object"
        ) {

            information =
                information.project;

        }

        if (
            !information ||
            typeof information !== "object" ||
            Array.isArray(information)
        ) {

            return null;

        }

        return information;

    }

    /* =====================================================
       MARK EXISTING CARD SLOT AS FILLED

       Uses the existing slot maker API.

       Does not create or resize anything.
    ===================================================== */

    function markCardFilled(card) {

        if (!card?.frame || !card?.cardContainer) {
            return false;
        }

        let marked = false;

        if (
            window.ProjectSlotMaker &&
            typeof window.ProjectSlotMaker.markCardFilled === "function"
        ) {

            marked =
                window.ProjectSlotMaker.markCardFilled(
                    card.cardNumber
                );

        }

        /* =====================================
           UPDATE EXISTING SLOT ATTRIBUTES
        ====================================== */

        card.frame.dataset.filled =
            "true";

        card.frame.dataset.cardLoaded =
            "true";

        card.cardContainer.dataset.filled =
            "true";

        card.cardContainer.dataset.cardLoaded =
            "true";

        /* =====================================
           REMOVE EMPTY SLOT BORDER

           The card iframe itself remains in
           its original slot.
        ====================================== */

        card.frame.style.border =
            "none";

        card.cardContainer.style.border =
            "none";

        console.log(
            "[MY PROJECTS] EXISTING CARD SLOT FILLED:",
            {
                cardNumber: card.cardNumber,
                frame: card.frame,
                container: card.cardContainer,
                slotMakerConfirmed: marked
            }
        );

        return true;

    }

    /* =====================================================
       SEND ACCOUNT STATUS TO ONE CARD
    ===================================================== */

    function sendAccountStatusToCard(card) {

        if (!card?.frame?.contentWindow) {
            return false;
        }

        card.frame.contentWindow.postMessage({

            type: "project-account-status-update",

            accountStatus:
                getAccountStatus()

        }, window.location.origin);

        return true;

    }

    /* =====================================================
       SEND PROJECT DATA TO ONE CARD
    ===================================================== */

    function sendProjectToCard(card) {

        if (!informationReady) {
            return false;
        }

        if (!card?.frame?.contentWindow) {
            return false;
        }

        const record =
            findProjectRecord({
                url: card.projectPath
            });

        if (!record) {

            console.error(
                "[MY PROJECTS] PROJECT RECORD NOT FOUND:",
                card.projectPath
            );

            return false;

        }

        const project =
            getProjectJSON(record);

        if (!project) {

            console.error(
                "[MY PROJECTS] PROJECT INFORMATION INVALID:",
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

        /* =====================================
           MARK THE EXISTING SLOT FILLED
        ====================================== */

        markCardFilled(card);

        return true;

    }

    /* =====================================================
       CONNECT TO EXISTING PROJECT SLOTS

       IMPORTANT:

       This function does not create any HTML.

       It takes the existing objects created by
       project-slot-maker.js and builds references
       to their existing iframe elements.
    ===================================================== */

    function connectToExistingSlots(slots) {

        if (!Array.isArray(slots)) {

            throw new Error(
                "Project slots are not an array."
            );

        }

        projectCards = [];

        slots.forEach((slot, index) => {

            if (!slot) {
                return;
            }

            const frame =
                slot.cardFrame;

            const cardContainer =
                slot.cardContainer;

            const debugFrame =
                slot.debugFrame;

            const debugContainer =
                slot.debugContainer;

            /* =====================================
               VERIFY EXISTING CARD SLOT
            ====================================== */

            if (!frame) {

                console.error(
                    "[MY PROJECTS] EXISTING CARD IFRAME MISSING:",
                    slot
                );

                return;

            }

            if (!cardContainer) {

                console.error(
                    "[MY PROJECTS] EXISTING CARD CONTAINER MISSING:",
                    slot
                );

                return;

            }

            if (
                frame.classList.contains("projectCardSlot") !== true
            ) {

                console.error(
                    "[MY PROJECTS] EXISTING IFRAME HAS WRONG CLASS:",
                    frame
                );

                return;

            }

            if (frame.parentElement !== cardContainer) {

                console.error(
                    "[MY PROJECTS] CARD IFRAME IS NOT INSIDE ITS EXISTING CONTAINER:",
                    slot
                );

                return;

            }

            /* =====================================
               GET EXISTING PROJECT INFORMATION
            ====================================== */

            const jsonFile =
                slot.jsonFile || {};

            const projectPath =
                slot.projectPath ||
                jsonFile.url ||
                frame.dataset.projectPath;

            const filename =
                slot.filename ||
                jsonFile.filename ||
                frame.dataset.projectFilename ||
                getFilename(projectPath);

            const cardNumber =
                Number(slot.cardNumber) || index + 1;

            /* =====================================
               CREATE REFERENCE ONLY

               No DOM elements are created here.
            ====================================== */

            const card = {

                cardNumber,

                jsonFile: projectPath,

                filename,

                folder: jsonFile.folder,

                projectPath,

                wrapper: slot.projectGroup,

                projectGroup: slot.projectGroup,

                cardContainer,

                frame,

                debugContainer,

                debugFrame,

                record: null,

                project: null,

                frameLoaded: false,

                projectSent: false

            };

            /* =====================================
               KEEP EXISTING SLOT EMPTY UNTIL FILLED
            ====================================== */

            frame.dataset.filled =
                "false";

            frame.dataset.cardLoaded =
                "false";

            cardContainer.dataset.filled =
                "false";

            cardContainer.dataset.cardLoaded =
                "false";

            /* =====================================
               VERIFY EXISTING DEBUG SLOT

               This script does not modify it.
            ====================================== */

            if (
                debugFrame &&
                debugContainer &&
                debugFrame.parentElement !== debugContainer
            ) {

                console.warn(
                    "[MY PROJECTS] DEBUG IFRAME IS NOT INSIDE ITS EXISTING CONTAINER:",
                    slot
                );

            }

            /* =====================================
               REGISTER EXISTING CARD REFERENCE
            ====================================== */

            projectCards.push(card);

            console.log(
                "[MY PROJECTS] CONNECTED TO EXISTING CARD SLOT:",
                {
                    cardNumber,
                    projectPath,
                    filename,
                    existingFrame: frame,
                    existingContainer: cardContainer,
                    existingDebugFrame: debugFrame,
                    existingDebugContainer: debugContainer
                }
            );

        });

        totalProjects =
            projectCards.length;

        window.ProjectCards =
            projectCards;

        window.ProjectCardsReady =
            false;

        console.log(
            "[MY PROJECTS] EXISTING SLOT CONNECTION COMPLETE:",
            {
                slotsReceived: slots.length,
                existingCardSlotsConnected: projectCards.length,
                newSlotsCreated: 0
            }
        );

        return projectCards;

    }

    /* =====================================================
       FILL ONE EXISTING CARD SLOT

       Loads the card template into the iframe
       that already exists inside the slot maker.

       Does not create another iframe.
    ===================================================== */

    function fillExistingCardSlot(card) {

        if (!card?.frame) {
            return false;
        }

        const frame =
            card.frame;

        /* =====================================
           PREVENT DUPLICATE CARD LOADING
        ====================================== */

        if (
            frame.dataset.cardTemplateLoading === "true" ||
            frame.dataset.cardTemplateLoaded === "true"
        ) {

            console.log(
                "[MY PROJECTS] CARD SLOT ALREADY LOADING OR LOADED:",
                card.cardNumber
            );

            return true;

        }

        /* =====================================
           LOAD EVENT

           The listener is attached BEFORE src
           changes from about:blank.
        ====================================== */

        frame.addEventListener("load", () => {

            const currentURL =
                frame.contentWindow?.location?.href || "";

            if (
                currentURL === "about:blank" &&
                frame.dataset.cardTemplateLoading !== "true"
            ) {

                return;

            }

            frame.dataset.cardTemplateLoading =
                "false";

            frame.dataset.cardTemplateLoaded =
                "true";

            card.frameLoaded = true;

            console.log(
                "[MY PROJECTS] CARD TEMPLATE LOADED INTO EXISTING SLOT:",
                {
                    cardNumber: card.cardNumber,
                    projectPath: card.projectPath,
                    frame
                }
            );

            /* =====================================
               SEND PROJECT INFORMATION
            ====================================== */

            if (informationReady) {

                card.projectSent =
                    sendProjectToCard(card);

            }

            /* =====================================
               SEND ACCOUNT STATUS
            ====================================== */

            sendAccountStatusToCard(card);

        }, { once: false });

        /* =====================================
           MARK TEMPLATE AS LOADING
        ====================================== */

        frame.dataset.cardTemplateLoading =
            "true";

        /* =====================================
           LOAD TEMPLATE INTO EXISTING IFRAME

           THIS IS THE EXISTING SLOT.

           No new iframe is created.
        ====================================== */

        frame.src =
            CARD_TEMPLATE;

        console.log(
            "[MY PROJECTS] FILLING EXISTING CARD SLOT:",
            {
                cardNumber: card.cardNumber,
                frame,
                template: CARD_TEMPLATE
            }
        );

        return true;

    }

    /* =====================================================
       FILL ALL EXISTING CARD SLOTS
    ===================================================== */

    function fillExistingCardSlots() {

        let started = 0;

        projectCards.forEach(card => {

            if (fillExistingCardSlot(card)) {
                started++;
            }

        });

        console.log(
            "[MY PROJECTS] EXISTING CARD SLOTS STARTED:",
            {
                totalSlots: projectCards.length,
                slotsStarted: started,
                newSlotsCreated: 0
            }
        );

        return started;

    }

    /* =====================================================
       FIND REQUESTED PROJECT
    ===================================================== */

    function findRequestedProject(projectPath) {

        const targetPath =
            normalizePath(projectPath);

        const targetFilename =
            getFilename(projectPath);

        return projectCards.find(card => {

            return normalizePath(
                card.projectPath
            ) === targetPath;

        }) || projectCards.find(card => {

            return getFilename(
                card.projectPath
            ) === targetFilename;

        }) || null;

    }

    /* =====================================================
       VIEW GAME / PROJECT DATA REQUEST
    ===================================================== */

    function handleProjectDataRequest(event, message) {

        const card =
            findRequestedProject(message.projectPath);

        if (!card) {

            event.source.postMessage({

                type: "project-card-project-data",

                requestId: message.requestId,

                error: "Project card could not be matched.",

                projectPath: message.projectPath

            }, event.origin);

            return;

        }

        if (!card.project) {

            sendProjectToCard(card);

        }

        if (!card.project) {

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

            project: card.project,

            filename: card.filename,

            projectPath: card.projectPath,

            url: card.record?.url || card.projectPath,

            button: message.button || null,

            card: message.card || null,

            totalProjects

        }, event.origin);

    }

    /* =====================================================
       MESSAGE LISTENER
    ===================================================== */

    window.addEventListener("message", event => {

        if (event.origin !== window.location.origin) {
            return;
        }

        const message = event.data;

        if (
            !message ||
            typeof message !== "object"
        ) {
            return;
        }

        if (
            message.type === "project-card-request-project-data"
        ) {

            handleProjectDataRequest(
                event,
                message
            );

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

            jsonFoundCount.textContent =
                String(jsonFiles.length);

        }

        if (validProjectCount) {

            validProjectCount.textContent =
                String(validFolders.length);

        }

        if (invalidProjectCount) {

            invalidProjectCount.textContent =
                String(invalidFolders.length);

        }

    }

    /* =====================================================
       VERIFY EXISTING PROJECT SLOT STRUCTURE
    ===================================================== */

    function verifyProjectGroupStructure(card) {

        const group =
            card.projectGroup;

        const children =
            group
                ? Array.from(group.children)
                : [];

        return {

            cardNumber:
                card.cardNumber,

            directChildCount:
                children.length,

            firstChildIsProjectCard:
                children[0] === card.cardContainer,

            secondChildIsDebugContainer:
                children[1] === card.debugContainer,

            existingCardContainer:
                card.cardContainer,

            existingCardIframe:
                card.frame,

            cardIframeInsideContainer:
                card.frame.parentElement === card.cardContainer,

            existingDebugContainer:
                card.debugContainer,

            existingDebugIframe:
                card.debugFrame,

            cardTemplateLoaded:
                card.frame.dataset.cardTemplateLoaded === "true",

            cardFilled:
                card.frame.dataset.cardLoaded === "true",

            projectPath:
                card.projectPath

        };

    }

    /* =====================================================
       NOTIFY DEBUG LOADER

       The debug loader owns its existing debug iframe.

       This script does not load debug HTML or change
       the debug iframe src.
    ===================================================== */

    function notifyDebugLoader() {

        const debugSlots =
            projectCards
                .map(card => card.debugFrame)
                .filter(Boolean);

        const debugEvent =
            new CustomEvent("projectDebugSlotsCreated", {

                detail: {

                    slots: debugSlots,

                    cards: projectCards,

                    totalSlots: debugSlots.length,

                    totalProjects

                }

            });

        window.dispatchEvent(debugEvent);

        console.log(
            "[MY PROJECTS] EXISTING DEBUG SLOTS:",
            {
                totalSlots: debugSlots.length,
                debugSlotsFound:
                    container.querySelectorAll(
                        ".projectGroup .projectDebugSlot"
                    ).length,
                debugHTMLLoadedByThisScript: false
            }
        );

    }

    /* =====================================================
       LOAD PROJECT CARDS

       ORDER:

       01. Wait for slot maker.
       02. Get existing slots.
       03. Load project information.
       04. Connect to existing slots.
       05. Load card template into existing iframes.
       06. Send project information after iframe loads.
       07. Notify separate debug loader.
    ===================================================== */

    async function loadProjectCards() {

        if (!container) {

            throw new Error(
                "projectCardsContainer was not found."
            );

        }

        if (!window.ProjectLoader) {

            throw new Error(
                "ProjectLoader is unavailable."
            );

        }

        if (
            typeof window.ProjectLoader.discoverProjectFiles !== "function"
        ) {

            throw new Error(
                "ProjectLoader.discoverProjectFiles() is unavailable."
            );

        }

        if (status) {

            status.textContent =
                "Waiting for project slots...";

        }

        /* =====================================
           RESET STATE

           Does not remove or recreate slots.
        ====================================== */

        projectCards = [];

        projectRecords = [];

        informationReady = false;

        totalProjects = 0;

        window.ProjectCards = [];

        window.ProjectCardsReady = false;

        if (emptyMessage) {
            emptyMessage.hidden = true;
        }

        if (errorMessage) {

            errorMessage.hidden = true;

            errorMessage.textContent = "";

        }

        /* =====================================
           WAIT FOR SLOT MAKER
        ====================================== */

        const slots =
            await waitForProjectSlots();

        if (!Array.isArray(slots)) {

            throw new Error(
                "The slot maker did not provide an array of slots."
            );

        }

        /* =====================================
           GET DISCOVERED JSON FILES

           ProjectLoader already discovered these
           files for the slot maker.

           Do not create slots again.
        ====================================== */

        const jsonFiles =
            window.ProjectLoader.getDiscoveredProjectFiles();

        const folders =
            window.ProjectLoader.getDiscoveredFolders();

        if (!Array.isArray(jsonFiles)) {

            throw new Error(
                "ProjectLoader returned an invalid JSON file list."
            );

        }

        updateStatistics(
            jsonFiles,
            folders
        );

        /* =====================================
           VERIFY SLOT COUNT
        ====================================== */

        if (slots.length !== jsonFiles.length) {

            console.warn(
                "[MY PROJECTS] SLOT COUNT DOES NOT MATCH JSON COUNT:",
                {
                    jsonFiles: jsonFiles.length,
                    existingSlots: slots.length
                }
            );

        }

        /* =====================================
           NO PROJECTS FOUND
        ====================================== */

        if (jsonFiles.length === 0 || slots.length === 0) {

            if (emptyMessage) {
                emptyMessage.hidden = false;
            }

            if (projectCount) {
                projectCount.textContent = "0 Projects";
            }

            if (status) {

                status.textContent =
                    "No existing project slots were found.";

            }

            window.ProjectCards = [];

            window.ProjectCardsReady = true;

            return [];

        }

        /* =====================================
           LOAD PROJECT INFORMATION
        ====================================== */

        if (status) {

            status.textContent =
                "Loading project information...";

        }

        projectRecords =
            await loadProjectInformation();

        /* =====================================
           CONNECT TO EXISTING SLOTS

           NO GROUP CREATION.
           NO CONTAINER CREATION.
           NO IFRAME CREATION.
        ====================================== */

        connectToExistingSlots(slots);

        /* =====================================
           SET INFORMATION READY
        ====================================== */

        informationReady = true;

        /* =====================================
           FILL EXISTING CARD IFRAMES

           Loads project-card.html into the
           existing projectCardSlot iframes.
        ====================================== */

        fillExistingCardSlots();

        /* =====================================
           NOTIFY DEBUG LOADER

           The debug loader remains responsible
           for loading its debug content.
        ====================================== */

        notifyDebugLoader();

        /* =====================================
           REGISTER PROJECT CARDS
        ====================================== */

        window.ProjectCards =
            projectCards;

        window.ProjectCardsReady =
            true;

        /* =====================================
           BROADCAST ACCOUNT STATUS
        ====================================== */

        broadcastAccountStatusToCards();

        /* =====================================
           UPDATE PROJECT COUNT
        ====================================== */

        if (projectCount) {

            projectCount.textContent =
                `${projectCards.length} ${
                    projectCards.length === 1
                        ? "Project"
                        : "Projects"
                }`;

        }

        /* =====================================
           UPDATE EMPTY MESSAGE
        ====================================== */

        if (emptyMessage) {

            emptyMessage.hidden =
                projectCards.length > 0;

        }

        /* =====================================
           COUNT MATCHED PROJECT INFORMATION
        ====================================== */

        const matchedCount =
            projectCards.filter(card => {

                const record =
                    findProjectRecord({
                        url: card.projectPath
                    });

                return getProjectJSON(record) !== null;

            }).length;

        /* =====================================
           UPDATE STATUS
        ====================================== */

        if (status) {

            status.textContent =
                `Found ${jsonFiles.length} JSON files. ` +
                `Connected to ${projectCards.length} existing card slots. ` +
                `Matched information for ${matchedCount} projects.`;

        }

        /* =====================================
           VERIFY EXISTING STRUCTURE
        ====================================== */

        const structureReport =
            projectCards.map(card => {

                return verifyProjectGroupStructure(card);

            });

        console.log(
            "[MY PROJECTS] EXISTING SLOT STRUCTURE:",
            structureReport
        );

        /* =====================================
           VERIFY SLOT OWNERSHIP
        ====================================== */

        console.log(
            "[MY PROJECTS] SLOT OWNERSHIP VERIFICATION:",
            {

                slotsReceived:
                    slots.length,

                existingCardSlotsConnected:
                    projectCards.length,

                existingDebugSlots:
                    projectCards.filter(card => card.debugFrame).length,

                newProjectGroupsCreated:
                    0,

                newCardContainersCreated:
                    0,

                newCardIframesCreated:
                    0,

                newDebugContainersCreated:
                    0,

                newDebugIframesCreated:
                    0

            }
        );

        /* =====================================
           PROJECT LOADING REPORT
        ====================================== */

        console.log(
            "[MY PROJECTS] CARD FILLING STARTED:",
            {

                jsonFilesFound:
                    jsonFiles.length,

                informationRecordsFound:
                    projectRecords.length,

                existingProjectSlots:
                    slots.length,

                existingCardSlotsConnected:
                    projectCards.length,

                cardsWithMatchingInformation:
                    matchedCount

            }
        );

        /* =====================================
           DISPATCH COMPLETION EVENT
        ====================================== */

        window.dispatchEvent(
            new CustomEvent("projectCardsCreated", {

                detail: {

                    cards: projectCards,

                    slots,

                    debugSlots:
                        projectCards.map(card => card.debugFrame),

                    jsonFilesFound:
                        jsonFiles.length,

                    cardsConnected:
                        projectCards.length,

                    informationRecordsFound:
                        projectRecords.length,

                    cardsWithInformation:
                        matchedCount,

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
                "[MY PROJECTS] PROJECT LOADING FAILED:",
                error
            );

            if (status) {

                status.textContent =
                    "Project loading failed: " +
                    error.message;

            }

            if (errorMessage) {

                errorMessage.textContent =
                    error.message;

                errorMessage.hidden = false;

            }

            window.ProjectCardsReady = false;

        }

    }

    /* =====================================================
       START
    ===================================================== */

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
