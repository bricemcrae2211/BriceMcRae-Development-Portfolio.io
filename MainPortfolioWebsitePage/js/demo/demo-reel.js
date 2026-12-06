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

    let videos = [];
    let selectedVideoIndex = -1;

    function showStatus(message) {

        if (!status) {
            return;
        }

        status.textContent = message;
        status.hidden = false;

    }

    function getVideoURL(filename) {

        return new URL(
            `../../../videos/${encodeURIComponent(filename)}`,
            document.baseURI
        ).href;

    }

    function renderInformation(videoInformation) {

        if (!information) {
            return;
        }

        information.replaceChildren();

        [
            ["Description", videoInformation.description],
            ["Video file", videoInformation.filename],
            ["Format", videoInformation.format]
        ].forEach(([label, value]) => {

            if (!value) {
                return;
            }

            const paragraph = document.createElement("p");
            paragraph.textContent = `${label}: ${value}`;
            information.appendChild(paragraph);

        });

    }

    function selectVideo(index) {

        const selectedVideo = videos[index];

        if (!selectedVideo || !video || !source) {
            return;
        }

        selectedVideoIndex = index;
        video.pause();

        source.src = getVideoURL(selectedVideo.filename);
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
        preview.src = getVideoURL(videoInformation.filename);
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

        const metadata = await response.json();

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

            if (
                !videoInformation ||
                typeof videoInformation.title !== "string" ||
                typeof videoInformation.filename !== "string" ||
                !videoInformation.filename.trim() ||
                /[\\/]/.test(videoInformation.filename)
            ) {
                throw new Error(
                    "A video entry in the description JSON is invalid."
                );
            }

            return {
                title: videoInformation.title,
                description:
                    videoInformation.description ||
                    metadata.description,
                filename: videoInformation.filename,
                mimeType:
                    videoInformation.mimeType || "video/mp4",
                format:
                    videoInformation.format || "VIDEO",
                isMainVideo:
                    videoInformation.isMainVideo === true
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
        showStatus(
            "The demo reel video could not be loaded. Check that the video file is available."
        );
    });

    loadDemoReelInformation().catch(error => {
        console.error("[DEMO REEL] Could not load video information:", error);
        showStatus(error.message);
    });

})();
