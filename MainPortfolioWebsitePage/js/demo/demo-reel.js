"use strict";

(() => {

    const video = document.getElementById("demoReelVideo");
    const source = video?.querySelector("source");
    const title = document.getElementById("demoReelTitle");
    const category = document.getElementById("demoReelCategory");
    const description =
        document.getElementById("demoReelDescription");
    const format = document.querySelector(".video-format-label");
    const featuredTitle =
        document.getElementById("demoReelFeaturedTitle");
    const information =
        document.getElementById("demoReelVideoInformation");
    const status = document.getElementById("demoReelStatus");
    const emptyMessage =
        document.getElementById("demoReelEmptyMessage");
    const videoCount =
        document.getElementById("demoReelVideoCount");
    const videoSlots =
        document.getElementById("demoReelVideoSlots");

    const MIN_VIDEO_SLOTS = 5;
    const routeParameters =
        new URLSearchParams(window.location.search);
    const requestedProjectID =
        (routeParameters.get("projectId") || "").trim();
    const requestedProjectPath =
        normalizeProjectJSONPath(
            routeParameters.get("projectPath") || ""
        );
    const isEmbeddedProjectVideo =
        routeParameters.get("embed") === "project-videos";

    let videos = [];
    let selectedVideoIndex = -1;
    let projectVideoFolderURL = null;

    function normalizeProjectJSONPath(value) {

        if (typeof value !== "string" || !value.trim()) {
            return "";
        }

        let pathname = value.trim().replace(/\\/g, "/");

        try {
            pathname = new URL(pathname, document.baseURI).pathname;
        } catch {
            // Continue with the supplied path when it is not a URL.
        }

        const segments = pathname.split("/").filter(Boolean);
        const projectsIndex = segments
            .map(segment => segment.toLowerCase())
            .lastIndexOf("projects");

        if (projectsIndex < 0) {
            return "";
        }

        return segments
            .slice(projectsIndex)
            .map(segment => {
                try {
                    return decodeURIComponent(segment);
                } catch {
                    return segment;
                }
            })
            .join("/");

    }

    function getEncodedPath(path) {

        return path
            .split("/")
            .map(function (part) {
                try {
                    return encodeURIComponent(decodeURIComponent(part));
                } catch {
                    return encodeURIComponent(part);
                }
            })
            .join("/");

    }

    function getRawGitHubVideoURL(url) {

        if (typeof url !== "string" || !url.trim()) {
            return "";
        }

        try {
            const parsed = new URL(url);
            const parts = parsed.pathname.split("/").filter(Boolean);

            if (
                parsed.hostname !== "github.com" ||
                parts.length < 5 ||
                parts[2] !== "blob"
            ) {
                return url;
            }

            const [owner, repository, , branch, ...fileParts] = parts;

            return (
                "https://raw.githubusercontent.com/" +
                owner + "/" +
                repository + "/" +
                branch + "/" +
                getEncodedPath(fileParts.join("/"))
            );
        } catch {
            return "";
        }

    }

    function getProjectVideos(project) {

        const videoLists = [
            project.exportedFiles?.videos,
            project.videos,
            project.projectVideos,
            project.projectMedia?.videos
        ];

        const savedVideos = videoLists.find(Array.isArray) || [];
        const projectDescription =
            project.shortDescription ||
            project.description ||
            "";

        return savedVideos.map(function (entry, index) {

            const path = entry?.path || entry?.fullPath || "";
            const filename =
                entry?.filename ||
                entry?.fileName ||
                entry?.name ||
                path.split("/").pop() ||
                "";
            const mimeType =
                entry?.mimeType ||
                entry?.type ||
                "";

            return {
                title:
                    entry?.title ||
                    entry?.name ||
                    entry?.fileName ||
                    `Video ${index + 1}`,
                description:
                    entry?.description ||
                    entry?.videoDescription ||
                    projectDescription,
                filename,
                path,
                mimeType,
                format:
                    entry?.format ||
                    mimeType.split("/").pop()?.toUpperCase() ||
                    filename.split(".").pop()?.toUpperCase() ||
                    "VIDEO",
                category:
                    entry?.videoCategory ||
                    entry?.category ||
                    "PROJECT VIDEO",
                fallbackURL:
                    getRawGitHubVideoURL(entry?.url),
                isMainVideo:
                    entry?.isMainVideo === true
            };

        });

    }

    async function loadProjectVideoInformation() {

        if (window.ProjectIDLoadPromise) {
            await window.ProjectIDLoadPromise;
        }

        let record;

        try {
            const saved = window.localStorage.getItem(
                "selectedProjectInformation"
            );
            record = saved ? JSON.parse(saved) : null;
        } catch (error) {
            throw new Error(
                "Selected project information could not be read: " +
                error.message
            );
        }

        const project = record?.project;
        const projectID =
            project?.projectId ||
            project?.id ||
            record?.projectMetadata?.id;

        if (!project || String(projectID || "").trim() !== requestedProjectID) {
            throw new Error(
                "The selected project does not match the project ID in this URL."
            );
        }

        const storedProjectPath = normalizeProjectJSONPath(
            record.jsonFile?.path ||
            record.projectInformation?.jsonPath
        );

        if (
            requestedProjectPath &&
            storedProjectPath &&
            requestedProjectPath !== storedProjectPath
        ) {
            throw new Error(
                "The selected project JSON path does not match this URL."
            );
        }

        const projectJSONPath =
            requestedProjectPath || storedProjectPath;

        if (!projectJSONPath) {
            throw new Error(
                "The project JSON path is missing from this video page."
            );
        }

        const repositoryRoot = new URL(
            "../../../",
            document.baseURI
        );
        const projectJSONURL = new URL(
            getEncodedPath(projectJSONPath),
            repositoryRoot
        );

        projectVideoFolderURL =
            new URL("./", projectJSONURL);

        return {
            title:
                project.projectTitle ||
                project.title ||
                project.name ||
                "Project Videos",
            category: "PROJECT VIDEOS",
            description:
                project.shortDescription ||
                project.description ||
                "",
            videos: getProjectVideos(project)
        };

    }

    function showStatus(message) {

        if (!status) {
            return;
        }

        status.textContent = message;
        status.hidden = false;

    }

    function getVideoURL(videoInformation) {

        if (projectVideoFolderURL) {

            const path = String(
                videoInformation.path ||
                `videos/${videoInformation.filename}`
            ).trim().replace(/\\/g, "/");

            if (/^https?:\/\//i.test(path)) {
                return path;
            }

            const parts = path.split("/").filter(Boolean);

            if (
                parts.length === 0 ||
                parts.some(part => part === "." || part === "..")
            ) {
                throw new Error(
                    `Project video path is invalid: ${path}`
                );
            }

            const isRepositoryPath =
                parts[0].toLowerCase() === "projects";
            const baseURL = isRepositoryPath
                ? new URL("../../../", document.baseURI)
                : projectVideoFolderURL;

            return new URL(
                getEncodedPath(parts.join("/")),
                baseURL
            ).href;

        }

        const path = videoInformation.path ||
            `videos/${videoInformation.filename}`;
        const pathParts = path.split("/");

        if (
            pathParts.length < 2 ||
            pathParts[0] !== "videos" ||
            pathParts
                .slice(1)
                .some(part => !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(part))
        ) {
            throw new Error(
                `Video path is invalid: ${path}`
            );
        }

        return new URL(
            `../../../videos/${pathParts.slice(1).map(encodeURIComponent).join("/")}`,
            document.baseURI
        ).href;

    }

    function renderInformation(videoInformation) {

        if (!information) {
            return;
        }

        information.replaceChildren();

        const paragraph = document.createElement("p");
        paragraph.textContent =
            videoInformation.description || "No video description provided.";
        information.appendChild(paragraph);

    }

    function selectVideo(index) {

        const selectedVideo = videos[index];

        if (!selectedVideo || !video || !source) {
            return;
        }

        selectedVideoIndex = index;
        video.pause();

        source.removeAttribute("data-fallback-attempt");
        source.src = getVideoURL(selectedVideo);
        source.type =
            selectedVideo.mimeType || "video/mp4";

        video.hidden = false;

        if (emptyMessage) {
            emptyMessage.hidden = true;
        }

        video.load();

        if (featuredTitle) {
            featuredTitle.textContent =
                `FEATURED VIDEO: ${selectedVideo.title}`;
        }

        if (format) {
            format.textContent =
                selectedVideo.format || "VIDEO";
        }

        renderInformation(selectedVideo);

        videoSlots
            ?.querySelectorAll(".demo-reel-video-slot")
            .forEach((slot, slotIndex) => {

                const isSelected =
                    slotIndex === selectedVideoIndex;

                slot.classList.toggle("active", isSelected);
                slot.setAttribute(
                    "aria-pressed",
                    String(isSelected)
                );

            });

    }

    function createVideoSlot(videoInformation, index) {

        const button = document.createElement("button");
        button.type = "button";
        button.className = "demo-reel-video-slot";
        button.setAttribute("role", "listitem");
        button.setAttribute(
            "aria-label",
            `Play ${videoInformation.title}`
        );
        button.setAttribute(
            "aria-pressed",
            String(index === selectedVideoIndex)
        );

        if (index === selectedVideoIndex) {
            button.classList.add("active");
        }

        const previewContainer =
            document.createElement("span");

        previewContainer.className =
            "demo-reel-video-preview-container";

        const preview = document.createElement("video");
        preview.className = "demo-reel-video-preview";
        preview.muted = true;
        preview.playsInline = true;
        preview.preload = "metadata";
        preview.src = getVideoURL(videoInformation);
        preview.setAttribute("aria-hidden", "true");

        const playIcon = document.createElement("span");
        playIcon.className = "demo-reel-video-play-icon";
        playIcon.textContent = "▶";
        playIcon.setAttribute("aria-hidden", "true");

        previewContainer.append(preview, playIcon);

        const videoTitle = document.createElement("span");
        videoTitle.className = "demo-reel-video-title";
        videoTitle.textContent = videoInformation.title;

        const videoNumber = document.createElement("span");
        videoNumber.className = "demo-reel-video-number";
        videoNumber.textContent =
            `VIDEO ${index + 1}`;

        button.append(
            previewContainer,
            videoTitle,
            videoNumber
        );

        button.addEventListener(
            "click",
            () => selectVideo(index)
        );

        return button;

    }

    function createEmptySlot(index) {

        const slot = document.createElement("div");
        slot.className = "demo-reel-video-slot empty";
        slot.setAttribute("role", "listitem");
        slot.setAttribute("aria-label", `Empty video slot ${index + 1}`);

        const preview = document.createElement("span");
        preview.className = "demo-reel-video-preview-container empty";

        const playIcon = document.createElement("span");
        playIcon.className = "demo-reel-video-play-icon";
        playIcon.textContent = "▶";
        playIcon.setAttribute("aria-hidden", "true");

        const emptyText = document.createElement("span");
        emptyText.className = "demo-reel-video-empty-text";
        emptyText.textContent = `EMPTY VIDEO SLOT ${index + 1}`;

        preview.appendChild(playIcon);
        slot.append(preview, emptyText);

        return slot;

    }

    function renderVideoSlots() {

        if (!videoSlots) {
            return;
        }

        videoSlots.replaceChildren();

        const slotCount =
            Math.max(MIN_VIDEO_SLOTS, videos.length);

        for (let index = 0; index < slotCount; index++) {

            const slot = videos[index]
                ? createVideoSlot(videos[index], index)
                : createEmptySlot(index);

            videoSlots.appendChild(slot);

        }

        if (videoCount) {
            videoCount.textContent =
                `${videos.length} ${videos.length === 1 ? "video" : "videos"} · ` +
                `${slotCount} slots`;
        }

    }

    async function loadDemoReelInformation() {

        if (
            !video ||
            !source ||
            !information ||
            !videoSlots
        ) {
            throw new Error(
                "The demo reel page is missing required video elements."
            );
        }

        let metadata;

        if (requestedProjectID) {
            metadata = await loadProjectVideoInformation();
        } else {
            const metadataURL = new URL(
                "../../../videos/demo-reel.json",
                document.baseURI
            );

            const response = await fetch(metadataURL, {
                cache: "no-cache"
            });

            if (!response.ok) {
                throw new Error(
                    `Video description request failed (${response.status}).`
                );
            }

            metadata = await response.json();
        }

        if (
            !metadata ||
            typeof metadata !== "object" ||
            typeof metadata.description !== "string" ||
            !Array.isArray(metadata.videos)
        ) {
            throw new Error(
                "The video description JSON has an invalid format."
            );
        }

        videos = metadata.videos.map(videoInformation => {

            const videoPath =
                typeof videoInformation?.path === "string" &&
                videoInformation.path.trim()
                    ? videoInformation.path.trim()
                    : `videos/${videoInformation?.filename || ""}`;
            const videoPathParts = videoPath.split("/");
            const projectVideoPathIsValid =
                requestedProjectID &&
                videoPathParts.length > 1 &&
                !videoPathParts.some(
                    part => part === "." || part === ".."
                );

            if (
                !videoInformation ||
                typeof videoInformation.title !== "string" ||
                (
                    !requestedProjectID &&
                    (
                        typeof videoInformation.description !== "string" ||
                        !videoInformation.description.trim()
                    )
                ) ||
                typeof videoInformation.filename !== "string" ||
                !videoInformation.filename.trim() ||
                /[\\/]/.test(videoInformation.filename) ||
                (
                    requestedProjectID
                        ? !projectVideoPathIsValid
                        : (
                            videoPathParts.length < 2 ||
                            videoPathParts[0] !== "videos" ||
                            videoPathParts[videoPathParts.length - 1] !==
                                videoInformation.filename ||
                            videoPathParts
                                .slice(1)
                                .some(part =>
                                    !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(part)
                                )
                        )
                )
            ) {
                throw new Error(
                    requestedProjectID
                        ? "A project video entry needs a title, filename, and valid project-relative path."
                        : "A video entry needs a title, description, and valid videos-folder path."
                );
            }

            return {
                title: videoInformation.title,
                description:
                    videoInformation.description || "",
                filename: videoInformation.filename,
                path: videoPath,
                mimeType:
                    videoInformation.mimeType || "video/mp4",
                format:
                    videoInformation.format || "VIDEO",
                isMainVideo:
                    videoInformation.isMainVideo === true,
                fallbackURL:
                    videoInformation.fallbackURL || ""
            };

        });

        if (title && metadata.title) {
            title.textContent = metadata.title;
            document.title = metadata.title;
        }

        if (category && metadata.category) {
            category.textContent = metadata.category;
        }

        if (description) {
            description.textContent = metadata.description;
        }

        renderVideoSlots();

        const mainVideoIndex = videos.findIndex(
            videoInformation => videoInformation.isMainVideo
        );

        if (videos.length > 0) {
            selectVideo(mainVideoIndex >= 0 ? mainVideoIndex : 0);
        } else {
            video.pause();
            source.removeAttribute("src");
            video.load();
            video.hidden = true;

            if (emptyMessage) {
                emptyMessage.hidden = false;
            }

            if (featuredTitle) {
                featuredTitle.textContent = "FEATURED VIDEO";
            }

            if (videoCount) {
                videoCount.textContent = "0 videos · 5 slots";
            }

            information.replaceChildren();
            const emptyInfo = document.createElement("p");
            emptyInfo.textContent =
                "No video descriptions are available.";
            information.appendChild(emptyInfo);
        }

    }

    renderVideoSlots();

    video?.addEventListener("error", () => {
        const selectedVideo = videos[selectedVideoIndex];
        const fallbackURL = selectedVideo?.fallbackURL;

        if (
            fallbackURL &&
            source &&
            source.src !== fallbackURL &&
            source.dataset.fallbackAttempt !== selectedVideo.path
        ) {
            source.dataset.fallbackAttempt =
                selectedVideo.path;
            source.src = fallbackURL;
            video.load();
            return;
        }

        showStatus(
            "The demo reel video could not be loaded. Check that the video file is available."
        );
    });

    function reportEmbeddedHeight() {

        if (
            !isEmbeddedProjectVideo ||
            window.parent === window
        ) {
            return;
        }

        window.parent.postMessage(
            {
                type: "project-demo-reel-height",
                height: Math.ceil(
                    document.querySelector(".demo-reel-page")?.scrollHeight ||
                    document.body.scrollHeight
                )
            },
            window.location.origin
        );

    }

    if (
        isEmbeddedProjectVideo &&
        typeof ResizeObserver !== "undefined"
    ) {
        const page = document.querySelector(".demo-reel-page");
        const resizeObserver = new ResizeObserver(
            reportEmbeddedHeight
        );

        if (page) {
            resizeObserver.observe(page);
        }

        window.addEventListener(
            "resize",
            reportEmbeddedHeight
        );

        window.addEventListener(
            "load",
            reportEmbeddedHeight,
            { once: true }
        );
    }

    loadDemoReelInformation().catch(error => {
        console.error("[DEMO REEL] Could not load video information:", error);
        showStatus(error.message);
    });

})();
