
"use strict";

/* =========================================================
   PROJECT SLOT MAKER

   ONLY CREATES:
   - Project groups
   - Project card containers
   - Project card iframes
   - Debug containers
   - Debug iframes

   ZERO CONTROL OVER IFRAME DIMENSIONS OR CONTENT.
   Sets only each outer project group's masonry row span,
   using dimensions supplied by the card/debug iframes.

   NO WIDTH.
   NO HEIGHT.
   NO IFRAME INLINE STYLES.
   NO RESIZING.
   NO IFRAME CONTENT MODIFICATION.
   ========================================================= */

(() => {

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

    let projectSlots = [];
    let masonryResizeObserver = null;
    let masonryFrame = null;

    function updateProjectGroupSpans() {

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

    function scheduleMasonryArrangement() {

        if (masonryFrame !== null) {
            cancelAnimationFrame(masonryFrame);
        }

        masonryFrame =
            requestAnimationFrame(() => {

                masonryFrame = null;
                updateProjectGroupSpans();

            });

    }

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

        window.addEventListener(
            "resize",
            scheduleMasonryArrangement
        );

        window.addEventListener(
            "message",
            event => {

                if (
                    event.origin !==
                    window.location.origin
                ) {
                    return;
                }

                if (
                    event.data?.type ===
                    "project-card-resized" &&
                    projectSlots.some(
                        slot =>
                            slot.cardFrame.contentWindow ===
                            event.source
                    )
                ) {
                    scheduleMasonryArrangement();
                }

            }
        );

    }

    function normalizePath(value) {

        const path = String(value || "").trim();

        if (!path) return "";

        try {
            return new URL(path, document.baseURI).href;
        } catch {
            return path;
        }
    }

    function getFilename(value) {

        return normalizePath(value)
            .split("/")
            .pop()
            .split("?")[0] || "project.json";
    }

    /* =====================================================
       CREATE IFRAME

       NO DIMENSIONS OR STYLING ARE ASSIGNED.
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
            jsonFile.filename || getFilename(projectPath);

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
       CREATE ALL SLOTS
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
       PUBLIC API
       ===================================================== */

    window.ProjectSlots = projectSlots;

    window.ProjectSlotMaker = {

        createAll: createProjectSlots,

        getAll: () => projectSlots,

        get: cardNumber =>
            projectSlots.find(
                slot =>
                    slot.cardNumber === Number(cardNumber)
            ) || null,

        markCardFilled,
        markDebugFilled

    };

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
       INITIALIZE
       ===================================================== */

    async function initialize() {

        try {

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
                typeof window.ProjectLoader.discoverProjectFiles
                !== "function"
            ) {
                throw new Error(
                    "discoverProjectFiles() is unavailable."
                );
            }

            if (status) {
                status.textContent =
                    "Discovering JSON files...";
            }

            window.ProjectSlotsReady = false;

            await window.ProjectLoader.discoverProjectFiles();

            const jsonFiles =
                window.ProjectLoader.getDiscoveredProjectFiles();

            if (!Array.isArray(jsonFiles)) {
                throw new Error(
                    "Discovered JSON files are not an array."
                );
            }

            updateCounters(jsonFiles);

            createProjectSlots(jsonFiles);

            if (status) {
                status.textContent =
                    `Found ${jsonFiles.length} JSON files. ` +
                    `Created ${projectSlots.length} cards and ` +
                    `${projectSlots.length} debug slots.`;
            }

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
                    iframeDimensionsModified: false,
                    iframeStylesModified: false,
                    cardContentModified: false,
                    masonryGroupsPositioned: true
                }
            );

        } catch (error) {

            console.error(
                "[PROJECT SLOT MAKER] FAILED:",
                error
            );

            window.ProjectSlotsReady = false;

            if (status) {
                status.textContent =
                    "Slot creation failed: " + error.message;
            }

            if (errorMessage) {
                errorMessage.textContent = error.message;
                errorMessage.hidden = false;
            }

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
