"use strict";

(() => {
    const S = window.ProjectSystem;

    if (!S) {
        throw new Error("Load 01-project-config.js first.");
    }

    const state = S.state;

    function getLoaders() {
        const text = window.ProjectTextInformationLoader;
        const images = window.ProjectImageLoader;
        const videos = window.ProjectVideoLoader;

        if (!text) {
            throw new Error("Text Information Loader is missing.");
        }

        if (!images) {
            throw new Error("Image Loader is missing.");
        }

        if (!videos) {
            throw new Error("Video Loader is missing.");
        }

        return { text, images, videos };
    }

    /* =====================================================
       COMPLETE COLLECTION

       COMBINES THE THREE INDEPENDENT LOADERS.
    ===================================================== */

    function collect() {
        const loaders = getLoaders();

        const fields = loaders.text.collect();
        const images = loaders.images.collect();
        const videos = loaders.videos.collect();
        const archives = loaders.videos.collectArchives();
        const downloads = loaders.videos.collectDownloads();

        return {
            collectedAt: new Date().toISOString(),

            collectionCount: state.collectionCount + 1,

            projectInformation: { ...fields },

            formFields: fields,

            images,

            videos,

            archives,

            downloads,

            totals: {
                textFields: Object.keys(fields).length,

                images: images.total,

                imagePreviews: images.previewTotal,

                videos: videos.total,

                videoFiles: videos.files.length,

                videoPreviews: videos.previews.length,

                selectedVideoFiles: videos.selectedFiles.length,

                mainVideos: videos.structure.mainVideo.length,

                additionalVideos: videos.structure.allVideos.filter(
                    video => video.isAdditional
                ).length,

                archives: archives.total,

                downloads: downloads.total
            }
        };
    }

    /* =====================================================
       COMPARISON SNAPSHOT

       FILES ARE COMPARED USING THEIR REAL INFORMATION.
    ===================================================== */

    function comparisonSnapshot(value) {
        return JSON.stringify(value, (key, v) => {
            if (
                key === "collectedAt" ||
                key === "collectionCount"
            ) {
                return undefined;
            }

            if (S.isFile(v)) {
                return {
                    name: v.name,
                    size: v.size,
                    lastModified: v.lastModified,
                    type: v.type
                };
            }

            return v;
        });
    }

    /* =====================================================
       SAFE JSON DISPLAY
    ===================================================== */

    function displaySafe(value, seen = new WeakSet()) {
        if (value === null || value === undefined) {
            return value;
        }

        if (S.isFile(value)) {
            return {
                fileName: value.name,
                type: value.type,
                size: value.size,
                sizeMB: +(value.size / 1048576).toFixed(2),
                lastModified: value.lastModified
            };
        }

        if (
            typeof Blob !== "undefined" &&
            value instanceof Blob
        ) {
            return {
                type: value.type,
                size: value.size,
                sizeMB: +(value.size / 1048576).toFixed(2)
            };
        }

        if (typeof value !== "object") {
            return value;
        }

        if (value instanceof Date) {
            return value.toISOString();
        }

        if (seen.has(value)) {
            return "[Circular Reference]";
        }

        seen.add(value);

        if (Array.isArray(value)) {
            return value.map(item => displaySafe(item, seen));
        }

        const output = {};

        for (const key of Object.keys(value)) {
            try {
                output[key] = displaySafe(value[key], seen);
            } catch (error) {
                output[key] = "[Unable to display]";
            }
        }

        return output;
    }

    /* =====================================================
       CREATE DEBUG WINDOW
    ===================================================== */

    function createOverlay() {
        let overlay = document.getElementById(
            "projectInformationDebugOverlay"
        );

        if (overlay) return overlay;

        const style = document.createElement("style");

        style.id = "projectInformationDebugStyles";

        style.textContent = `
            #projectInformationDebugOverlay {
                position: fixed;
                inset: 0;
                z-index: 999999;
                display: none;
                flex-direction: column;
                background: rgba(0,0,0,.96);
                color: #eeeeee;
                font-family: Arial, sans-serif;
                padding: 18px;
                box-sizing: border-box;
            }

            #projectInformationDebugOverlay.visible {
                display: flex;
            }

            #projectInformationDebugOverlay .pid-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 15px;
                flex-wrap: wrap;
                border-bottom: 1px solid #444;
                padding-bottom: 12px;
            }

            #projectInformationDebugOverlay .pid-title {
                font-size: 19px;
                font-weight: bold;
            }

            #projectInformationDebugOverlay .pid-status {
                color: #70df91;
                font-size: 12px;
                margin-top: 5px;
            }

            #projectInformationDebugOverlay .pid-controls {
                display: flex;
                gap: 8px;
                flex-wrap: wrap;
            }

            #projectInformationDebugOverlay button {
                background: #292929;
                color: white;
                border: 1px solid #666;
                padding: 9px 15px;
                border-radius: 5px;
                cursor: pointer;
            }

            #projectInformationDebugOverlay button:hover {
                background: #444;
            }

            #projectInformationDebugOverlay .pid-totals {
                display: grid;
                grid-template-columns: repeat(auto-fit,minmax(110px,1fr));
                gap: 8px;
                padding: 12px 0;
            }

            #projectInformationDebugOverlay .pid-stat {
                background: #191919;
                border: 1px solid #383838;
                border-radius: 6px;
                padding: 10px;
            }

            #projectInformationDebugOverlay .pid-stat strong {
                display: block;
                font-size: 21px;
                color: #78baff;
                margin-bottom: 4px;
            }

            #projectInformationDebugOverlay .pid-content {
                flex: 1;
                min-height: 0;
                overflow: auto;
                background: #101010;
                border: 1px solid #383838;
                border-radius: 6px;
            }

            #projectInformationDebugOverlay pre {
                padding: 15px;
                margin: 0;
                font-family: Consolas, monospace;
                font-size: 12px;
                line-height: 1.55;
                white-space: pre-wrap;
                overflow-wrap: anywhere;
                color: #d7e5f5;
            }

            #projectInformationDebugOverlay .pid-footer {
                padding-top: 9px;
                color: #999;
                font-size: 11px;
            }

            @media(max-width:600px) {
                #projectInformationDebugOverlay {
                    padding: 9px;
                }

                #projectInformationDebugOverlay pre {
                    font-size: 10px;
                }
            }
        `;

        document.head.appendChild(style);

        overlay = document.createElement("div");
        overlay.id = "projectInformationDebugOverlay";

        overlay.innerHTML = `
            <div class="pid-header">
                <div>
                    <div class="pid-title">
                        PROJECT INFORMATION COLLECTOR
                    </div>

                    <div class="pid-status" id="pidStatus">
                        Waiting for collection...
                    </div>
                </div>

                <div class="pid-controls">
                    <button type="button" id="pidRefresh">
                        COLLECT NOW
                    </button>

                    <button type="button" id="pidCopy">
                        COPY COLLECTION JSON
                    </button>

                    <button type="button" id="pidClose">
                        CLOSE (ESC)
                    </button>
                </div>
            </div>

            <div class="pid-totals" id="pidTotals"></div>

            <div class="pid-content">
                <pre id="pidJSON">Waiting for project information...</pre>
            </div>

            <div class="pid-footer">
                Press P to open or close this window.
                Information is collected by the three separate loaders.
            </div>
        `;

        document.body.appendChild(overlay);

        overlay.querySelector("#pidClose").addEventListener(
            "click",
            closeOverlay
        );

        overlay.querySelector("#pidRefresh").addEventListener(
            "click",
            () => {
                state.lastJSON = "";
                refresh();
            }
        );

        overlay.querySelector("#pidCopy").addEventListener(
            "click",
            copyCollection
        );

        return overlay;
    }

    /* =====================================================
       UPDATE DEBUG WINDOW
    ===================================================== */

    function updateOverlay(value) {
        const overlay = document.getElementById(
            "projectInformationDebugOverlay"
        );

        if (!overlay) return;

        const totals = value?.totals || {};

        const statContainer = overlay.querySelector("#pidTotals");
        const jsonContainer = overlay.querySelector("#pidJSON");
        const status = overlay.querySelector("#pidStatus");

        if (!statContainer || !jsonContainer || !status) return;

        const stats = [
            ["TEXT FIELDS", totals.textFields],
            ["IMAGES", totals.images],
            ["IMAGE PREVIEWS", totals.imagePreviews],
            ["VIDEOS", totals.videos],
            ["VIDEO FILES", totals.videoFiles],
            ["MAIN VIDEOS", totals.mainVideos],
            ["ADDITIONAL VIDEOS", totals.additionalVideos],
            ["ARCHIVES", totals.archives],
            ["DOWNLOADS", totals.downloads]
        ];

        statContainer.replaceChildren();

        stats.forEach(([label, number]) => {
            const card = document.createElement("div");
            card.className = "pid-stat";

            const strong = document.createElement("strong");
            strong.textContent = String(number ?? 0);

            const caption = document.createElement("span");
            caption.textContent = label;

            card.append(strong, caption);
            statContainer.appendChild(card);
        });

        status.textContent =
            `COLLECTION #${value.collectionCount} | UPDATED: ${value.collectedAt}`;

        try {
            jsonContainer.textContent = JSON.stringify(
                displaySafe(value),
                null,
                2
            );
        } catch (error) {
            jsonContainer.textContent =
                "Unable to display collection: " + error.message;
        }
    }

    /* =====================================================
       COPY COLLECTION JSON
    ===================================================== */

    async function copyCollection() {
        const value = state.information;

        if (!value) {
            S.error("There is no collection to copy.");
            return;
        }

        try {
            const json = JSON.stringify(
                displaySafe(value),
                null,
                2
            );

            await navigator.clipboard.writeText(json);

            S.log("Collection JSON copied to clipboard.");
        } catch (error) {
            S.error("Could not copy collection JSON:", error);
        }
    }

    /* =====================================================
       OPEN / CLOSE DEBUG WINDOW
    ===================================================== */

    function openOverlay() {
        createOverlay();

        const overlay = document.getElementById(
            "projectInformationDebugOverlay"
        );

        overlay.classList.add("visible");

        state.lastJSON = "";

        refresh();
    }

    function closeOverlay() {
        const overlay = document.getElementById(
            "projectInformationDebugOverlay"
        );

        if (overlay) {
            overlay.classList.remove("visible");
        }
    }

    function toggleOverlay() {
        const overlay = document.getElementById(
            "projectInformationDebugOverlay"
        );

        if (overlay?.classList.contains("visible")) {
            closeOverlay();
        } else {
            openOverlay();
        }
    }

    /* =====================================================
       KEYBOARD

       P = OPEN / CLOSE
       ESC = CLOSE
    ===================================================== */

    function onKeyboard(event) {
        if (
            event.ctrlKey ||
            event.altKey ||
            event.metaKey ||
            event.repeat
        ) {
            return;
        }

        const target = event.target;

        const typing =
            target?.isContentEditable ||
            target?.closest?.(
                'input, textarea, select, [contenteditable="true"]'
            );

        if (event.key.toLowerCase() === "p") {
            if (typing) return;

            event.preventDefault();
            toggleOverlay();
            return;
        }

        if (event.key === "Escape") {
            closeOverlay();
        }
    }

    /* =====================================================
       REFRESH COLLECTION

       REBUILDS EVERYTHING FROM THE CURRENT PAGE.
    ===================================================== */

    function refresh() {
        try {
            const value = collect();

            const comparison = comparisonSnapshot(value);

            if (comparison === state.lastJSON) {
                return state.information;
            }

            state.lastJSON = comparison;

            state.collectionCount =
                (Number(state.collectionCount) || 0) + 1;

            value.collectionCount = state.collectionCount;

            state.information = value;

            window.ProjectCollectedInformation = value;

            updateOverlay(value);

            S.log(
                "Collection completed:",
                state.collectionCount,
                "Totals:",
                value.totals
            );

            window.dispatchEvent(
                new CustomEvent(
                    "projectInformationCollected",
                    {
                        detail: value
                    }
                )
            );

            return value;
        } catch (error) {
            S.error("Collection failed:", error);
            return null;
        }
    }

    /* =====================================================
       SCHEDULE COLLECTION
    ===================================================== */

    function schedule() {
        clearTimeout(state.timer);

        state.timer = setTimeout(() => {
            state.timer = null;
            refresh();
        }, 150);
    }

    /* =====================================================
       FORM INPUT LISTENER
    ===================================================== */

    function onInput(event) {
        const el = event.target;
        const root = S.container();

        if (!el || !root || !root.contains(el)) return;

        if (
            el.tagName === "TEXTAREA" ||
            (
                el.tagName === "INPUT" &&
                ![
                    "file",
                    "checkbox",
                    "radio",
                    "button",
                    "submit",
                    "reset"
                ].includes(el.type)
            )
        ) {
            schedule();
        }
    }

    /* =====================================================
       FORM CHANGE LISTENER
    ===================================================== */

    function onChange(event) {
        const el = event.target;
        const root = S.container();

        if (!el || !root || !root.contains(el)) return;

        if (
            el.tagName === "INPUT" ||
            el.tagName === "SELECT" ||
            el.tagName === "TEXTAREA"
        ) {
            schedule();
        }
    }

    /* =====================================================
       MEDIA LOAD / ERROR LISTENERS
    ===================================================== */

    function onMediaEvent(event) {
        const root = S.container();

        if (!root || !root.contains(event.target)) return;

        if (
            event.target instanceof HTMLImageElement ||
            event.target instanceof HTMLVideoElement
        ) {
            schedule();
        }
    }

    /* =====================================================
       WATCH PAGE CHANGES
    ===================================================== */

    function observePageChanges() {
        const root = S.container();

        if (!root || state.mediaObserver) return;

        state.mediaObserver = new MutationObserver(() => {
            schedule();
        });

        state.mediaObserver.observe(root, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: [
                "src",
                "poster",
                "href",
                "download",
                "alt",
                "title",
                "data-video-title",
                "data-video-tag",
                "data-video-category",
                "data-main-video",
                "data-file-name",
                "data-category"
            ]
        });
    }

    /* =====================================================
       INITIALIZE
    ===================================================== */

    function initialize() {
        if (state.initialized) return;

        getLoaders();

        state.initialized = true;

        state.collectionCount =
            Number(state.collectionCount) || 0;

        document.addEventListener(
            "input",
            onInput,
            true
        );

        document.addEventListener(
            "change",
            onChange,
            true
        );

        document.addEventListener(
            "keydown",
            onKeyboard,
            true
        );

        document.addEventListener(
            "load",
            onMediaEvent,
            true
        );

        document.addEventListener(
            "error",
            onMediaEvent,
            true
        );

        document.addEventListener(
            "projectLayoutLoaded",
            () => {
                clearTimeout(state.timer);
                state.timer = null;
                state.lastJSON = "";

                observePageChanges();
                refresh();
            }
        );

        createOverlay();
        observePageChanges();
        refresh();

        S.log(
            "Project Collection Debug initialized.",
            "Text loader: ready.",
            "Image loader: ready.",
            "Video loader: ready.",
            "Press P to display collection information."
        );
    }

    /* =====================================================
       PUBLIC API
    ===================================================== */

    window.ProjectInformationCollector = Object.freeze({
        initialize,

        collect,

        refresh,

        scheduleCollection: schedule,

        getInformation: () => state.information,

        getFormFields: () =>
            state.information?.formFields || {},

        getImageInformation: () =>
            state.information?.images || {
                files: [],
                previews: [],
                total: 0,
                previewTotal: 0
            },

        getVideoInformation: () =>
            state.information?.videos || {
                files: [],
                selectedFiles: [],
                previews: [],
                structure: {},
                total: 0
            },

        getVideoStructure: () =>
            window.ProjectVideoLoader.collectStructure(
                window.ProjectVideoLoader.collectSelectedFiles().videos
            ),

        getCollectionCount: () =>
            state.collectionCount,

        isRunning: () =>
            state.initialized,

        openOverlay,

        closeOverlay,

        toggleOverlay
    });

    /* =====================================================
       STARTUP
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