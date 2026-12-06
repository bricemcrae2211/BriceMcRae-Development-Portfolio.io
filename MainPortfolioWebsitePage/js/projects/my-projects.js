
"use strict";

/* =========================================================
   PROJECT SLOT MAKER

   RESPONSIBILITIES:
   01. Wait for project-loader.js automatic discovery.
   02. Read verified JSON file results.
   03. Create project groups.
   04. Create project card containers.
   05. Create project card iframes.
   06. Create debug containers.
   07. Create debug iframes.
   08. Arrange outer project groups using masonry row spans.
   09. Provide the created slots to other scripts.

   DISCOVERY:
   - Does NOT start discovery.
   - Does NOT restart discovery.
   - Does NOT call discoverProjectFiles().
   - Does NOT call runDiscovery().
   - Waits for ProjectLoader.isScanCompleted().
   - Reads ProjectLoader.getDiscoveredProjectFiles().

   IFRAME RESTRICTIONS:
   - Does not assign iframe width.
   - Does not assign iframe height.
   - Does not assign iframe inline styles.
   - Does not resize iframes.
   - Does not modify iframe content.
   - Does not control card or debug content.

   MASONRY:
   - Only sets the outer project group's grid row span.
   - Uses dimensions reported by the card and debug iframes.
========================================================= */

(() => {

    /* =====================================================
       SETTINGS
    ===================================================== */

    const SETTINGS = Object.freeze({

        DISCOVERY_CHECK_INTERVAL: 100,

        DISCOVERY_TIMEOUT: 120000,

        DISCOVERY_REPORT_INTERVAL: 1000

    });

    /* =====================================================
       EXISTING PAGE ELEMENTS
    ===================================================== */

    const container =
        document.getElementById("projectCardsContainer");

    const status =
        document.getElementById("projectLoadStatus");

    const jsonFoundCount =
        document.getElementById("jsonFoundCount");

    const projectCount =
        document.getElementById("projectCount");

    const emptyMessage =
        document.getElementById("projectsEmpty");

    const errorMessage =
        document.getElementById("projectError");

    /* =====================================================
       PRIVATE SLOT MAKER STATE
    ===================================================== */

    let projectSlots = [];

    let masonryResizeObserver = null;

    let masonryFrame = null;

    let discoveryCheckTimer = null;

    let initializationStarted = false;

    let initializationCompleted = false;

    let lastDiscoveryReport = "";

    /* =====================================================
       STATUS
    ===================================================== */

    function setStatus(message) {

        if (status) {
            status.textContent = message;
        }
    }

    /* =====================================================
       ERROR DISPLAY
    ===================================================== */

    function displayError(message) {

        console.error(
            "[PROJECT SLOT MAKER]",
            message
        );

        setStatus(
            "Slot creation failed: " + message
        );

        if (errorMessage) {

            errorMessage.textContent = message;

            errorMessage.hidden = false;
        }
    }

    /* =====================================================
       MASONRY GROUP ARRANGEMENT

       Only the outer project group receives grid-row-end.

       No iframe dimensions or styles are modified.
    ===================================================== */

    function updateProjectGroupSpans() {

        if (!container) return;

        const rowGap =
            parseFloat(
                window.getComputedStyle(container).rowGap
            ) || 0;

        const rowHeight = 1;

        projectSlots.forEach(slot => {

            const cardHeight =
                slot.cardFrame.getBoundingClientRect().height;

            const debugHeight =
                slot.debugFrame.getBoundingClientRect().height;

            const groupHeight =
                cardHeight + debugHeight;

            const rowSpan = Math.max(
                1,
                Math.ceil(
                    (groupHeight + rowGap) /
                    (rowHeight + rowGap)
                )
            );

            slot.projectGroup.style.gridRowEnd =
                `span ${rowSpan}`;

        });
    }

    /* =====================================================
       SCHEDULE MASONRY ARRANGEMENT
    ===================================================== */

    function scheduleMasonryArrangement() {

        if (masonryFrame !== null) {

            cancelAnimationFrame(masonryFrame);
        }

        masonryFrame = requestAnimationFrame(() => {

            masonryFrame = null;

            updateProjectGroupSpans();

        });
    }

    /* =====================================================
       OBSERVE MASONRY GROUPS
    ===================================================== */

    function observeMasonryGroups() {

        if (
            typeof ResizeObserver !== "undefined"
        ) {

            masonryResizeObserver?.disconnect();

            masonryResizeObserver =
                new ResizeObserver(() => {

                    scheduleMasonryArrangement();

                });

            projectSlots.forEach(slot => {

                masonryResizeObserver.observe(
                    slot.cardFrame
                );

                masonryResizeObserver.observe(
                    slot.debugFrame
                );

            });
        }

        window.removeEventListener(
            "resize",
            scheduleMasonryArrangement
        );

        window.addEventListener(
            "resize",
            scheduleMasonryArrangement
        );

    }

    /* =====================================================
       OBSERVE IFRAME RESIZE MESSAGES

       Messages are only used to update outer group spans.
    ===================================================== */

    function handleIframeMessage(event) {

        if (
            event.origin !== window.location.origin
        ) {
            return;
        }

        if (
            event.data?.type !== "project-card-resized"
        ) {
            return;
        }

        const belongsToProjectCard =
            projectSlots.some(slot =>
                slot.cardFrame.contentWindow === event.source
            );

        const belongsToProjectDebug =
            projectSlots.some(slot =>
                slot.debugFrame.contentWindow === event.source
            );

        if (
            belongsToProjectCard ||
            belongsToProjectDebug
        ) {
            scheduleMasonryArrangement();
        }
    }

    window.removeEventListener(
        "message",
        handleIframeMessage
    );

    window.addEventListener(
        "message",
        handleIframeMessage
    );

    /* =====================================================
       NORMALIZE PATH
    ===================================================== */

    function normalizePath(value) {

        const path = String(value || "").trim();

        if (!path) return "";

        try {

            return new URL(
                path,
                document.baseURI
            ).href;

        } catch {

            return path;
        }
    }

    /* =====================================================
       GET FILENAME
    ===================================================== */

    function getFilename(value) {

        return normalizePath(value)
            .split("/")
            .pop()
            .split("?")[0] || "project.json";
    }

    /* =====================================================
       CREATE IFRAME

       NO DIMENSIONS.
       NO INLINE STYLES.
       NO CONTENT MODIFICATION.
    ===================================================== */

    function createIframeSlot(
        className,
        title,
        jsonFile,
        cardNumber,
        slotType
    ) {

        const frame =
            document.createElement("iframe");

        const projectPath =
            normalizePath(jsonFile.url);

        frame.className = className;

        frame.title = title;

        frame.src = "about:blank";

        frame.dataset.cardNumber =
            String(cardNumber);

        frame.dataset.projectPath =
            projectPath;

        frame.dataset.jsonPath =
            projectPath;

        frame.dataset.projectFilename =
            jsonFile.filename ||
            getFilename(projectPath);

        frame.dataset.slotType =
            slotType;

        frame.dataset.filled = "false";

        if (slotType === "project-card") {

            frame.dataset.cardLoaded = "false";
        }

        if (slotType === "project-debug") {

            frame.dataset.debugLoaded = "false";
        }

        return frame;
    }

    /* =====================================================
       CREATE CARD CONTAINER
    ===================================================== */

    function createProjectCardContainer(
        cardNumber,
        jsonFile,
        filename
    ) {

        const cardContainer =
            document.createElement("div");

        cardContainer.className =
            "projectCardContainer";

        cardContainer.dataset.cardNumber =
            String(cardNumber);

        cardContainer.dataset.projectPath =
            normalizePath(jsonFile.url);

        cardContainer.dataset.projectFilename =
            filename;

        const frame =
            createIframeSlot(
                "projectCardSlot",
                `Project Card Slot ${cardNumber}`,
                jsonFile,
                cardNumber,
                "project-card"
            );

        cardContainer.appendChild(frame);

        return {
            container: cardContainer,
            frame
        };
    }

    /* =====================================================
       CREATE DEBUG CONTAINER
    ===================================================== */

    function createProjectDebugContainer(
        cardNumber,
        jsonFile,
        filename
    ) {

        const debugContainer =
            document.createElement("div");

        debugContainer.className =
            "projectDebugContainer";

        debugContainer.dataset.cardNumber =
            String(cardNumber);

        debugContainer.dataset.projectPath =
            normalizePath(jsonFile.url);

        debugContainer.dataset.projectFilename =
            filename;

        debugContainer.dataset.debugSlot =
            "true";

        const frame =
            createIframeSlot(
                "projectDebugSlot",
                `Project Debug Slot ${cardNumber}`,
                jsonFile,
                cardNumber,
                "project-debug"
            );

        debugContainer.appendChild(frame);

        return {
            container: debugContainer,
            frame
        };
    }

    /* =====================================================
       CREATE COMPLETE PROJECT GROUP

       CARD FIRST.
       DEBUG SECOND.
    ===================================================== */

    function createProjectGroup(
        cardNumber,
        jsonFile
    ) {

        const filename =
            jsonFile.filename ||
            getFilename(jsonFile.url);

        const projectPath =
            normalizePath(jsonFile.url);

        const projectGroup =
            document.createElement("div");

        projectGroup.className =
            "projectGroup";

        projectGroup.dataset.cardNumber =
            String(cardNumber);

        projectGroup.dataset.projectOrder =
            String(cardNumber);

        projectGroup.dataset.jsonFile =
            projectPath;

        projectGroup.dataset.projectFilename =
            filename;

        projectGroup.dataset.projectPath =
            projectPath;

        const card =
            createProjectCardContainer(
                cardNumber,
                jsonFile,
                filename
            );

        const debug =
            createProjectDebugContainer(
                cardNumber,
                jsonFile,
                filename
            );

        projectGroup.appendChild(card.container);

        projectGroup.appendChild(debug.container);

        container.appendChild(projectGroup);

        return {

            cardNumber,

            filename,

            projectPath,

            jsonFile,

            projectGroup,

            cardContainer: card.container,

            cardFrame: card.frame,

            debugContainer: debug.container,

            debugFrame: debug.frame

        };
    }

    /* =====================================================
       CREATE ALL PROJECT SLOTS
    ===================================================== */

    function createProjectSlots(jsonFiles) {

        container.replaceChildren();

        projectSlots = [];

        jsonFiles.forEach((jsonFile, index) => {

            projectSlots.push(
                createProjectGroup(
                    index + 1,
                    jsonFile
                )
            );

        });

        window.ProjectSlots = projectSlots;

        window.ProjectSlotsReady = true;

        updateProjectGroupSpans();

        observeMasonryGroups();

        return projectSlots;
    }

    /* =====================================================
       MARK CARD FILLED
    ===================================================== */

    function markCardFilled(cardNumber) {

        const slot =
            projectSlots.find(
                item =>
                    item.cardNumber === Number(cardNumber)
            );

        if (!slot) return false;

        slot.cardFrame.dataset.cardLoaded = "true";

        slot.cardFrame.dataset.filled = "true";

        slot.cardContainer.dataset.cardLoaded = "true";

        return true;
    }

    /* =====================================================
       MARK DEBUG FILLED
    ===================================================== */

    function markDebugFilled(cardNumber) {

        const slot =
            projectSlots.find(
                item =>
                    item.cardNumber === Number(cardNumber)
            );

        if (!slot) return false;

        slot.debugFrame.dataset.debugLoaded = "true";

        slot.debugFrame.dataset.filled = "true";

        slot.debugContainer.dataset.debugLoaded = "true";

        return true;
    }

    /* =====================================================
       PUBLIC SLOT MAKER API

       This API creates and reads slots.
       It has no discovery-start function.
    ===================================================== */

    window.ProjectSlots = projectSlots;

    window.ProjectSlotMaker = Object.freeze({

        createAll: createProjectSlots,

        getAll: () => projectSlots,

        get: cardNumber =>
            projectSlots.find(
                slot =>
                    slot.cardNumber === Number(cardNumber)
            ) || null,

        markCardFilled,

        markDebugFilled

    });

    /* =====================================================
       UPDATE COUNTERS
    ===================================================== */

    function updateCounters(jsonFiles) {

        if (jsonFoundCount) {

            jsonFoundCount.textContent =
                String(jsonFiles.length);
        }

        if (projectCount) {

            projectCount.textContent =
                `${jsonFiles.length} ${
                    jsonFiles.length === 1
                        ? "Project"
                        : "Projects"
                }`;
        }

        if (emptyMessage) {

            emptyMessage.hidden =
                jsonFiles.length > 0;
        }
    }

    /* =====================================================
       READ DISCOVERY REPORT

       This is only used to show progress.
       It never starts or changes discovery.
    ===================================================== */

    function readDiscoveryReport(loader) {

        try {

            if (
                typeof loader.getDiscoveryReport !== "function"
            ) {
                return "";
            }

            return loader.getDiscoveryReport() || "";

        } catch {

            return "";
        }
    }

    /* =====================================================
       WAIT FOR PRIVATE SCANNER

       The scanner starts itself.

       This function only waits until the scanner
       reports completion or failure.

       It never invokes a discovery function.
    ===================================================== */

    function waitForDiscovery() {

        return new Promise((resolve, reject) => {

            const startedAt = Date.now();

            discoveryCheckTimer = window.setInterval(() => {

                const loader = window.ProjectLoader;

                if (!loader) {

                    setStatus(
                        "Waiting for project-loader.js..."
                    );

                    if (
                        Date.now() - startedAt >
                        SETTINGS.DISCOVERY_TIMEOUT
                    ) {

                        clearInterval(discoveryCheckTimer);

                        discoveryCheckTimer = null;

                        reject(
                            new Error(
                                "ProjectLoader did not become available."
                            )
                        );
                    }

                    return;
                }

                if (
                    typeof loader.isScanCompleted !== "function" ||
                    typeof loader.isScanning !== "function" ||
                    typeof loader.getDiscoveredProjectFiles !== "function"
                ) {

                    clearInterval(discoveryCheckTimer);

                    discoveryCheckTimer = null;

                    reject(
                        new Error(
                            "ProjectLoader is missing required read-only APIs."
                        )
                    );

                    return;
                }

                const report =
                    readDiscoveryReport(loader);

                if (
                    report &&
                    report !== lastDiscoveryReport
                ) {

                    lastDiscoveryReport = report;
                }

                if (loader.isScanning()) {

                    setStatus(
                        "Project discovery is running..."
                    );

                    return;
                }

                if (loader.getScanError()) {

                    clearInterval(discoveryCheckTimer);

                    discoveryCheckTimer = null;

                    reject(
                        new Error(
                            "Project discovery failed: " +
                            loader.getScanError()
                        )
                    );

                    return;
                }

                if (loader.isScanCompleted()) {

                    clearInterval(discoveryCheckTimer);

                    discoveryCheckTimer = null;

                    resolve(
                        loader.getDiscoveredProjectFiles()
                    );

                    return;
                }

                if (
                    Date.now() - startedAt >
                    SETTINGS.DISCOVERY_TIMEOUT
                ) {

                    clearInterval(discoveryCheckTimer);

                    discoveryCheckTimer = null;

                    reject(
                        new Error(
                            "Timed out waiting for automatic project discovery."
                        )
                    );

                    return;
                }

                setStatus(
                    "Waiting for automatic project discovery..."
                );

            }, SETTINGS.DISCOVERY_CHECK_INTERVAL);

        });
    }

    /* =====================================================
       INITIALIZE

       Waits for project-loader.js.
       Reads its completed results.
       Creates slots.

       Does not start discovery.
    ===================================================== */

    async function initialize() {

        if (initializationStarted) return;

        initializationStarted = true;

        try {

            if (!container) {

                throw new Error(
                    "projectCardsContainer was not found."
                );
            }

            window.ProjectSlotsReady = false;

            setStatus(
                "Waiting for automatic project discovery..."
            );

            if (errorMessage) {
                errorMessage.hidden = true;
            }

            // Wait for the scanner to finish by itself.
            const jsonFiles = await waitForDiscovery();

            if (!Array.isArray(jsonFiles)) {

                throw new Error(
                    "Discovered JSON files are not an array."
                );
            }

            // Only verified scanner results are used.
            updateCounters(jsonFiles);

            // Create the existing project card/debug slots.
            createProjectSlots(jsonFiles);

            initializationCompleted = true;

            setStatus(
                `Found ${jsonFiles.length} verified JSON files. ` +
                `Created ${projectSlots.length} project cards and ` +
                `${projectSlots.length} debug slots.`
            );

            window.dispatchEvent(
                new CustomEvent("projectSlotsCreated", {

                    detail: {

                        slots: projectSlots,

                        cards: projectSlots.map(
                            slot => slot.cardFrame
                        ),

                        debugSlots: projectSlots.map(
                            slot => slot.debugFrame
                        ),

                        totalProjects: projectSlots.length,

                        totalCardSlots: projectSlots.length,

                        totalDebugSlots: projectSlots.length

                    }

                })
            );

            console.log(
                "[PROJECT SLOT MAKER] COMPLETE",
                {

                    projects: projectSlots.length,

                    cards: projectSlots.length,

                    debugSlots: projectSlots.length,

                    discoveryStartedBySlotMaker: false,

                    iframeDimensionsModified: false,

                    iframeStylesModified: false,

                    cardContentModified: false,

                    masonryGroupsPositioned: true

                }
            );

        } catch (error) {

            displayError(error.message);

            window.ProjectSlotsReady = false;

            window.dispatchEvent(
                new CustomEvent("projectSlotsCreationFailed", {

                    detail: {
                        message: error.message
                    }

                })
            );

        }
    }

    /* =====================================================
       START SLOT MAKER

       This starts slot creation only.
       It does not start project discovery.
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
