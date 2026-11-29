
"use strict";

(function () {

    /* =====================================================
       SETTINGS
    ===================================================== */

    const SETTINGS = {
        SECTION_SELECTOR:
            '#videos[data-game-section], #videos.game-section, [data-game-section="videos"]',

        MIN_VIDEO_SLOTS: 5,

        CHECK_INTERVAL: 100,

        MAX_ATTEMPTS: 600,

        GITHUB_RAW:
            "https://raw.githubusercontent.com/bricemcrae2211/BriceMcRae-Development-Portfolio.io",

        GITHUB_BRANCH: "main"
    };

    let attempts = 0;
    let slotsCreated = false;
    let checking = false;

    let currentProject = null;
    let currentInformation = null;
    let currentSection = null;

    let videos = [];
    let currentVideoIndex = -1;


    /* =====================================================
       CSS
    ===================================================== */

    function injectStyles() {

        if (document.getElementById("project-video-slot-styles")) {
            return;
        }

        const style = document.createElement("style");

        style.id = "project-video-slot-styles";

        style.textContent = `

            #videos .project-video-gallery {
                width: 100%;
                display: flex;
                flex-direction: column;
                gap: 16px;
                box-sizing: border-box;
                min-width: 0;
            }

            /* =============================================
               MAIN VIDEO AREA
            ============================================= */

            #videos .project-main-video-section {
                width: 100%;
                display: flex;
                flex-direction: column;
                gap: 10px;
            }

            #videos .project-main-video-title {
                color: #eeeeee;
                font-size: 18px;
                font-weight: 700;
                margin: 0;
                overflow-wrap: anywhere;
            }

            #videos .project-main-video-container {
                width: 100%;
                aspect-ratio: 16 / 9;
                position: relative;
                overflow: hidden;
                box-sizing: border-box;

                background:
                    linear-gradient(
                        145deg,
                        #252525,
                        #111111 45%,
                        #303030
                    );

                border: 2px solid #555555;
                border-radius: 12px;

                box-shadow:
                    inset 0 0 0 1px #111111,
                    0 5px 18px rgba(0,0,0,0.35);
            }

            #videos .project-main-video-container::before {
                content: "";
                position: absolute;
                inset: 0;
                border: 1px solid rgba(255,255,255,0.12);
                border-radius: inherit;
                pointer-events: none;
                z-index: 2;
            }

            #videos .project-main-video {
                display: block;
                width: 100%;
                height: 100%;
                object-fit: contain;
                background: #080808;
                position: relative;
                z-index: 1;
            }

            #videos .project-main-video-empty {
                position: absolute;
                inset: 0;
                display: flex;
                justify-content: center;
                align-items: center;
                flex-direction: column;
                gap: 8px;
                color: #888888;
                pointer-events: none;
                z-index: 0;
            }

            #videos .project-main-video-empty-icon {
                font-size: 42px;
                opacity: 0.55;
            }

            #videos .project-main-video-empty-text {
                font-size: 14px;
                font-weight: 600;
                letter-spacing: 1px;
                text-transform: uppercase;
            }

            /* =============================================
               VIDEO TOOLBAR
            ============================================= */

            #videos .project-video-toolbar {
                width: 100%;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                flex-wrap: wrap;
            }

            #videos .project-video-list-heading {
                color: #eeeeee;
                font-size: 16px;
                font-weight: 700;
                margin: 0;
            }

            #videos .project-video-count {
                color: #999999;
                font-size: 12px;
            }

            /* =============================================
               VIDEO SLOT SCROLL AREA
            ============================================= */

            #videos .project-video-scroll {
                display: flex;
                flex-direction: row;
                gap: 12px;

                width: 100%;
                min-width: 0;

                overflow-x: auto;
                overflow-y: hidden;

                padding: 5px 3px 14px;
                box-sizing: border-box;

                scroll-behavior: smooth;
                scroll-snap-type: x mandatory;

                scrollbar-width: thin;
                scrollbar-color: #777777 #202020;
            }

            #videos .project-video-scroll::-webkit-scrollbar {
                height: 9px;
            }

            #videos .project-video-scroll::-webkit-scrollbar-track {
                background: #202020;
                border-radius: 10px;
            }

            #videos .project-video-scroll::-webkit-scrollbar-thumb {
                background: #777777;
                border-radius: 10px;
            }

            /* =============================================
               VIDEO SLOTS
            ============================================= */

            #videos .project-video-slot {
                flex: 0 0 calc((100% - 48px) / 5);

                min-width: 150px;
                max-width: 260px;

                aspect-ratio: 16 / 10;

                display: flex;
                flex-direction: column;
                justify-content: center;
                align-items: center;

                gap: 8px;

                box-sizing: border-box;
                padding: 7px;

                background:
                    linear-gradient(
                        145deg,
                        #202020,
                        #090909 55%,
                        #292929
                    );

                border: 2px solid #505050;
                border-radius: 10px;

                overflow: hidden;

                cursor: pointer;

                scroll-snap-align: start;

                transition:
                    border-color 0.2s ease,
                    background 0.2s ease,
                    transform 0.2s ease,
                    box-shadow 0.2s ease;
            }

            #videos .project-video-slot:hover {
                border-color: #888888;

                background:
                    linear-gradient(
                        145deg,
                        #303030,
                        #111111 55%,
                        #383838
                    );

                transform: translateY(-2px);
            }

            #videos .project-video-slot.active {
                border-color: #4b9cff;

                box-shadow:
                    inset 0 0 0 1px rgba(75,156,255,0.3),
                    0 0 10px rgba(75,156,255,0.15);
            }

            #videos .project-video-slot.empty {
                cursor: default;
                opacity: 0.85;
            }

            #videos .project-video-slot.empty:hover {
                transform: none;
                border-color: #505050;
            }

            /* =============================================
               SLOT PLACEHOLDER
            ============================================= */

            #videos .project-video-empty-icon {
                color: #777777;
                font-size: 25px;
                opacity: 0.7;
            }

            #videos .project-video-empty-text {
                color: #777777;
                font-size: 11px;
                font-weight: 600;
                letter-spacing: 1px;
                text-align: center;
            }

            /* =============================================
               VIDEO PREVIEW
            ============================================= */

            #videos .project-video-preview-container {
                width: 100%;
                aspect-ratio: 16 / 9;

                background: #080808;

                border-radius: 6px;
                overflow: hidden;

                position: relative;
            }

            #videos .project-video-preview {
                width: 100%;
                height: 100%;

                display: block;
                object-fit: cover;

                pointer-events: none;
                background: #080808;
            }

            #videos .project-video-play-icon {
                position: absolute;
                inset: 0;

                display: flex;
                justify-content: center;
                align-items: center;

                color: white;
                font-size: 25px;
                text-shadow: 0 2px 8px black;

                pointer-events: none;
            }

            #videos .project-video-title {
                width: 100%;
                color: #eeeeee;
                font-size: 12px;
                font-weight: 600;
                line-height: 1.4;
                overflow-wrap: anywhere;
                text-align: center;
            }

            #videos .project-video-number {
                color: #999999;
                font-size: 10px;
            }

            /* =============================================
               RESPONSIVE
            ============================================= */

            @media (max-width: 900px) {

                #videos .project-video-slot {
                    flex-basis: calc((100% - 24px) / 3);
                }

            }

            @media (max-width: 550px) {

                #videos .project-video-slot {
                    flex-basis: 75%;
                }

            }

        `;

        document.head.appendChild(style);
    }


    /* =====================================================
       GET SELECTED INFORMATION
    ===================================================== */

    function getSelectedInformation() {

        let information = null;

        if (
            window.ProjectInformationLoader &&
            typeof window.ProjectInformationLoader.get === "function"
        ) {
            information = window.ProjectInformationLoader.get();
        }

        if (!information) {

            information =
                window.SelectedProjectInformation ||
                window.selectedProjectInformation ||
                window.projectInformation ||
                window.ProjectInformation ||
                null;
        }

        if (!information) {

            try {

                const stored = localStorage.getItem(
                    "selectedProjectInformation"
                );

                if (stored) {
                    information = JSON.parse(stored);
                }

            } catch (error) {

                console.error(
                    "[Video Slots] Could not read selected project:",
                    error
                );

            }
        }

        return information;
    }


    /* =====================================================
       GET PROJECT JSON
    ===================================================== */

    function getProject(information) {

        if (!information) return null;

        let project =
            information.projectJSON ||
            information.project ||
            information.completeSavedRecord?.project ||
            information.completeSavedRecord?.projectJSON ||
            information;

        if (typeof project === "string") {

            try {
                project = JSON.parse(project);
            } catch (error) {
                console.error(
                    "[Video Slots] Invalid project JSON:",
                    error
                );
                return null;
            }
        }

        if (
            !project ||
            typeof project !== "object" ||
            Array.isArray(project)
        ) {
            return null;
        }

        if (
            project.project &&
            typeof project.project === "object" &&
            !Array.isArray(project.project)
        ) {
            project = project.project;
        }

        return project;
    }


    /* =====================================================
       GET ACTUAL PROJECT FOLDER
    ===================================================== */

    function getProjectFolder(information, project) {

        const jsonPath =
            information?.jsonPath ||
            information?.projectInformation?.jsonPath ||
            information?.completeSavedRecord?.jsonPath ||
            project?.jsonPath ||
            "";

        if (jsonPath) {

            let cleanPath = String(jsonPath)
                .replace(/\\/g, "/")
                .split("?")[0]
                .split("#")[0];

            try {

                if (/^https?:\/\//i.test(cleanPath)) {
                    cleanPath = new URL(cleanPath).pathname;
                }

            } catch (error) {

                console.warn(
                    "[Video Slots] Could not parse JSON path:",
                    error
                );
            }

            cleanPath = cleanPath.replace(/^\/+/, "");

            const folder = cleanPath.substring(
                0,
                cleanPath.lastIndexOf("/")
            );

            if (folder) {
                return folder.replace(/\/+$/, "") + "/";
            }
        }

        if (project?.projectTitle) {

            return "projects/" +
                encodeURIComponent(project.projectTitle) +
                "/";
        }

        throw new Error("Project folder could not be found.");
    }


    /* =====================================================
       GET SAVED VIDEOS

       PRIORITY:
       exportedFiles.videos[]

       ALSO SUPPORTS:
       project.videos[]
       project.projectVideos[]
       project.projectMedia.videos[]
       ===================================================== */

    function getSavedVideos(project) {

        let savedVideos = [];

        if (Array.isArray(project.exportedFiles?.videos)) {

            savedVideos = project.exportedFiles.videos;

        } else if (Array.isArray(project.videos)) {

            savedVideos = project.videos;

        } else if (Array.isArray(project.projectVideos)) {

            savedVideos = project.projectVideos;

        } else if (Array.isArray(project.projectMedia?.videos)) {

            savedVideos = project.projectMedia.videos;
        }

        return savedVideos
            .filter(function (video) {

                return (
                    video &&
                    typeof video === "object" &&
                    typeof video.path === "string" &&
                    video.path.trim() !== ""
                );

            })
            .map(function (video, index) {

                return {

                    path: video.path,

                    name:
                        video.name ||
                        video.fileName ||
                        video.title ||
                        "Video " + (index + 1),

                    title:
                        video.title ||
                        video.name ||
                        video.fileName ||
                        "Video " + (index + 1),

                    type: video.type || "",

                    category: video.videoCategory || "",

                    isMainVideo: video.isMainVideo === true,

                    originalEntry: video,

                    index: index

                };

            });
    }


    /* =====================================================
       BUILD VIDEO URL
    ===================================================== */

    function getVideoURL(videoPath, projectFolder) {

        if (/^https?:\/\//i.test(videoPath)) {
            return videoPath;
        }

        let cleanPath = videoPath
            .replace(/\\/g, "/")
            .replace(/^\/+/, "")
            .replace(/^\.\/+/, "");

        const folder = projectFolder.replace(/\/+$/, "");

        if (cleanPath.startsWith(folder + "/")) {

            cleanPath = cleanPath.substring(
                folder.length + 1
            );
        }

        if (cleanPath.startsWith("projects/")) {

            const parts = cleanPath.split("/");

            const folderParts = folder.split("/");

            if (parts[1] === folderParts[1]) {
                cleanPath = parts.slice(2).join("/");
            }
        }

        const encodedPath = cleanPath
            .split("/")
            .map(encodeURIComponent)
            .join("/");

        return (
            SETTINGS.GITHUB_RAW +
            "/" +
            SETTINGS.GITHUB_BRANCH +
            "/" +
            folder.split("/")
                .map(encodeURIComponent)
                .join("/") +
            "/" +
            encodedPath
        );
    }


    /* =====================================================
       CREATE MAIN VIDEO SECTION
    ===================================================== */

    function createMainVideoSection(gallery) {

        const section = document.createElement("div");

        section.className = "project-main-video-section";

        const title = document.createElement("h3");

        title.className = "project-main-video-title";

        title.textContent = "Main Video";

        const container = document.createElement("div");

        container.className = "project-main-video-container";

        const empty = document.createElement("div");

        empty.className = "project-main-video-empty";

        empty.innerHTML = `
            <div class="project-main-video-empty-icon">▶</div>
            <div class="project-main-video-empty-text">
                No Main Video Available
            </div>
        `;

        const video = document.createElement("video");

        video.className = "project-main-video";

        video.controls = true;
        video.playsInline = true;
        video.preload = "metadata";

        video.setAttribute("controlsList", "nodownload");

        video.style.display = "none";

        video.addEventListener("loadedmetadata", function () {
            empty.style.display = "none";
            video.style.display = "block";
        });

        video.addEventListener("error", function () {
            video.style.display = "none";
            empty.style.display = "flex";
        });

        container.appendChild(empty);

        container.appendChild(video);

        section.appendChild(title);

        section.appendChild(container);

        gallery.appendChild(section);

        return {
            section: section,
            title: title,
            container: container,
            video: video,
            empty: empty
        };
    }


    /* =====================================================
       CREATE VIDEO TOOLBAR
    ===================================================== */

    function createVideoToolbar(gallery, total) {

        const toolbar = document.createElement("div");

        toolbar.className = "project-video-toolbar";

        const heading = document.createElement("h3");

        heading.className = "project-video-list-heading";

        heading.textContent = "Video Library";

        const count = document.createElement("span");

        count.className = "project-video-count";

        count.textContent = total + " Videos";

        toolbar.appendChild(heading);

        toolbar.appendChild(count);

        gallery.appendChild(toolbar);

        return {
            toolbar: toolbar,
            count: count
        };
    }


    /* =====================================================
       CREATE VIDEO SCROLL AREA
    ===================================================== */

    function createVideoScroll(gallery) {

        const scroll = document.createElement("div");

        scroll.className = "project-video-scroll";

        scroll.dataset.videoScroll = "true";

        gallery.appendChild(scroll);

        return scroll;
    }


    /* =====================================================
       CREATE EMPTY VIDEO SLOT
    ===================================================== */

    function createEmptySlot(index) {

        const slot = document.createElement("div");

        slot.className = "project-video-slot empty";

        slot.dataset.videoSlot = "true";

        slot.dataset.videoIndex = String(index);

        slot.innerHTML = `
            <div class="project-video-empty-icon">▶</div>
            <div class="project-video-empty-text">
                Empty Video Slot ${index + 1}
            </div>
        `;

        return slot;
    }


    /* =====================================================
       CREATE VIDEO SLOT
    ===================================================== */

    function createVideoSlot(videoInformation, index, mainVideo) {

        const slot = document.createElement("div");

        slot.className = "project-video-slot";

        slot.dataset.videoSlot = "true";

        slot.dataset.videoIndex = String(index);

        slot.dataset.videoPath = videoInformation.path;

        slot.setAttribute("role", "button");

        slot.setAttribute("tabindex", "0");

        slot.setAttribute(
            "aria-label",
            "Play " + videoInformation.title
        );

        const previewContainer = document.createElement("div");

        previewContainer.className =
            "project-video-preview-container";

        const preview = document.createElement("video");

        preview.className = "project-video-preview";

        preview.muted = true;

        preview.playsInline = true;

        preview.preload = "metadata";

        preview.src = videoInformation.url;

        const playIcon = document.createElement("div");

        playIcon.className = "project-video-play-icon";

        playIcon.textContent = "▶";

        previewContainer.appendChild(preview);

        previewContainer.appendChild(playIcon);

        const title = document.createElement("div");

        title.className = "project-video-title";

        title.textContent = videoInformation.title;

        const number = document.createElement("div");

        number.className = "project-video-number";

        number.textContent = "VIDEO " + (index + 1);

        slot.appendChild(previewContainer);

        slot.appendChild(title);

        slot.appendChild(number);


        /* SELECT VIDEO */

        function selectVideo() {

            currentVideoIndex = index;

            mainVideo.pause();

            mainVideo.src = videoInformation.url;

            mainVideo.dataset.videoPath =
                videoInformation.path;

            mainVideo.style.display = "block";

            mainVideo.load();

            const empty = mainVideo.parentElement.querySelector(
                ".project-main-video-empty"
            );

            if (empty) {
                empty.style.display = "none";
            }

            const mainTitle = currentSection.querySelector(
                ".project-main-video-title"
            );

            if (mainTitle) {
                mainTitle.textContent = videoInformation.title;
            }

            currentSection.querySelectorAll(
                ".project-video-slot"
            ).forEach(function (otherSlot) {

                otherSlot.classList.remove("active");

            });

            slot.classList.add("active");

            document.dispatchEvent(
                new CustomEvent("projectVideoSelected", {
                    detail: {
                        index: index,
                        title: videoInformation.title,
                        path: videoInformation.path,
                        url: videoInformation.url
                    }
                })
            );
        }

        slot.addEventListener("click", selectVideo);

        slot.addEventListener("keydown", function (event) {

            if (
                event.key === "Enter" ||
                event.key === " "
            ) {

                event.preventDefault();

                selectVideo();
            }

        });

        slot._projectVideoInformation = videoInformation;

        slot._selectVideo = selectVideo;

        return slot;
    }


    /* =====================================================
       CREATE GALLERY
    ===================================================== */

    function createGallery(project, information, section) {

        injectStyles();

        currentProject = project;

        currentInformation = information;

        currentSection = section;

        const projectFolder = getProjectFolder(
            information,
            project
        );

        const savedVideos = getSavedVideos(project);

        videos = savedVideos.map(function (video) {

            return {

                ...video,

                url: getVideoURL(
                    video.path,
                    projectFolder
                )

            };
        });


        /* FIND MAIN VIDEO */

        let mainVideoInformation = videos.find(
            function (video) {
                return video.isMainVideo;
            }
        );

        if (!mainVideoInformation && videos.length) {
            mainVideoInformation = videos[0];
        }


        /* CLEAR OLD GALLERY */

        let gallery = section.querySelector(
            ".project-video-gallery"
        );

        if (!gallery) {

            gallery = document.createElement("div");

            gallery.className = "project-video-gallery";

            section.appendChild(gallery);

        } else {

            gallery.replaceChildren();
        }


        /* ALWAYS CREATE MAIN VIDEO */

        const main = createMainVideoSection(gallery);


        /* LOAD MAIN VIDEO IF AVAILABLE */

        if (mainVideoInformation) {

            main.title.textContent =
                mainVideoInformation.title;

            main.video.src =
                mainVideoInformation.url;

            main.video.dataset.videoPath =
                mainVideoInformation.path;

            main.video.style.display = "block";

            main.empty.style.display = "none";

            currentVideoIndex = videos.indexOf(
                mainVideoInformation
            );

        } else {

            currentVideoIndex = -1;
        }


        /* ALWAYS CREATE VIDEO TOOLBAR */

        const toolbar = createVideoToolbar(
            gallery,
            videos.length
        );


        /* ALWAYS CREATE VIDEO SCROLL AREA */

        const scroll = createVideoScroll(gallery);


        /* CREATE A SLOT FOR EVERY VIDEO */

        videos.forEach(function (video, index) {

            const slot = createVideoSlot(
                video,
                index,
                main.video
            );

            scroll.appendChild(slot);

            if (video === mainVideoInformation) {
                slot.classList.add("active");
            }

        });


        /* ALWAYS CREATE AT LEAST FIVE SLOTS */

        const requiredSlots = Math.max(
            SETTINGS.MIN_VIDEO_SLOTS,
            videos.length
        );

        for (
            let index = videos.length;
            index < requiredSlots;
            index++
        ) {

            scroll.appendChild(
                createEmptySlot(index)
            );

        }


        /* UPDATE COUNT */

        toolbar.count.textContent =
            videos.length +
            (videos.length === 1 ? " Video" : " Videos");


        /* SAVE STATE */

        slotsCreated = true;


        /* PUBLIC API */

        window.ProjectVideoSlotCreator = {

            create: function () {

                slotsCreated = false;

                attempts = 0;

                checkForProjectAndSection();
            },

            getVideos: function () {
                return videos;
            },

            getSlots: function () {

                return currentSection
                    ? Array.from(
                        currentSection.querySelectorAll(
                            ".project-video-slot"
                        )
                    )
                    : [];
            },

            getTotal: function () {
                return videos.length;
            },

            getProject: function () {
                return currentProject;
            },

            getCurrentVideo: function () {
                return videos[currentVideoIndex] || null;
            },

            getMainVideo: function () {

                return currentSection
                    ? currentSection.querySelector(
                        ".project-main-video"
                    )
                    : null;
            },

            getGallery: function () {

                return currentSection
                    ? currentSection.querySelector(
                        ".project-video-gallery"
                    )
                    : null;
            },

            refresh: function () {

                slotsCreated = false;

                attempts = 0;

                currentProject = null;

                currentInformation = null;

                currentSection = null;

                videos = [];

                currentVideoIndex = -1;

                checkForProjectAndSection();
            }

        };


        /* LOGS */

        console.log("[Video Slots] Project:", project.projectTitle);

        console.log(
            "[Video Slots] Project folder:",
            projectFolder
        );

        console.log(
            "[Video Slots] Videos found:",
            videos.length
        );

        console.log(
            "[Video Slots] Total slots created:",
            scroll.children.length
        );

        console.log(
            "[Video Slots] Main video:",
            mainVideoInformation?.path || "Empty"
        );


        /* EVENT */

        document.dispatchEvent(
            new CustomEvent("projectVideoSlotsCreated", {
                detail: {
                    total: videos.length,
                    slotCount: scroll.children.length,
                    videos: videos,
                    gallery: gallery,
                    project: project.projectTitle,
                    projectFolder: projectFolder
                }
            })
        );

        return true;
    }


    /* =====================================================
       FIND VIDEO SECTION
    ===================================================== */

    function findVideoSection() {

        return document.querySelector(
            SETTINGS.SECTION_SELECTOR
        );
    }


    /* =====================================================
       CHECK FOR PROJECT AND SECTION
    ===================================================== */

    function checkForProjectAndSection() {

        if (slotsCreated || checking) return;

        checking = true;

        try {

            const information = getSelectedInformation();

            const project = getProject(information);

            const section = findVideoSection();

            if (project && section) {

                createGallery(
                    project,
                    information,
                    section
                );

                return;
            }

            attempts++;

            if (attempts >= SETTINGS.MAX_ATTEMPTS) {

                console.error(
                    "[Video Slots] Could not find project or video section.",
                    {
                        projectFound: Boolean(project),
                        sectionFound: Boolean(section)
                    }
                );

                return;
            }

        } catch (error) {

            console.error(
                "[Video Slots] Gallery creation failed:",
                error
            );

        } finally {

            checking = false;
        }

        setTimeout(
            checkForProjectAndSection,
            SETTINGS.CHECK_INTERVAL
        );
    }


    /* =====================================================
       START
    ===================================================== */

    function start() {

        injectStyles();

        const observer = new MutationObserver(function () {

            if (!slotsCreated) {
                checkForProjectAndSection();
            }

        });

        observer.observe(document.documentElement, {
            childList: true,
            subtree: true
        });

        checkForProjectAndSection();
    }


    /* =====================================================
       INITIALIZE
    ===================================================== */

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            start,
            { once: true }
        );

    } else {

        start();
    }

})();
