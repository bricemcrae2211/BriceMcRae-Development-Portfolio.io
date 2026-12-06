
"use strict";

window.ProjectExportStructure = (() => {

    const IMAGE_KEYS = [
        "screenshots",
        "gameplayImages",
        "environmentImages",
        "characterImages",
        "uiImages",
        "technicalImages",
        "others"
    ];

    const VIDEO_KEYS = [
        "gameplayVideos",
        "developmentVideos",
        "technicalDemonstrations",
        "trailers",
        "additionalVideos",
        "others"
    ];

    const COVER_KEYS = [
        "cover",
        "coverData",
        "coverImage"
    ];

    const IMAGE_FOLDERS = {
        cover: "images/cover",
        coverData: "images/cover",
        coverImage: "images/cover",
        screenshots: "images/screenshots",
        gameplayImages: "images/screenshots",
        environmentImages: "images/screenshots",
        characterImages: "images/screenshots",
        uiImages: "images/screenshots",
        technicalImages: "images/screenshots",
        others: "images/screenshots"
    };

    const VIDEO_FOLDERS = {
        mainVideo: "videos/main",
        mainProjectVideo: "videos/main"
    };

    const DOWNLOAD_FOLDERS = {
        mainDownload: "downloads",
        download: "downloads",
        downloads: "downloads",
        versions: "downloads/version-history",
        versionHistory: "downloads/version-history",
        downloadVersionHistory: "downloads/version-history",
        projectDocuments: "documents/projectDocuments"
    };

    function normalizeTag(value) {
        if (Array.isArray(value)) {
            value = value.find(v =>
                typeof v === "string" && v.trim()
            ) || "";
        }

        return typeof value === "string"
            ? value.trim()
            : "";
    }

    function getTag(media) {
        if (!media || typeof media !== "object") {
            return "";
        }

        return normalizeTag(
            media.tags ||
            media.tag ||
            media.videoTags ||
            media.videoTag ||
            media.imageTags ||
            media.imageTag ||
            ""
        );
    }

    function safeFolder(value) {
        const cleaned = normalizeTag(value)
            .toLowerCase()
            .replace(/[^a-z0-9 _-]/g, "")
            .replace(/\s+/g, "-")
            .replace(/-+/g, "-")
            .replace(/^-|-$/g, "");

        if (!cleaned) {
            return "";
        }

        return window.ProjectExportUtils.safeName(cleaned);
    }

    function getVideoCategory(media, fallback = "") {
        if (!media || typeof media !== "object") {
            return safeFolder(fallback);
        }

        return safeFolder(
            media.category ||
            media.videoCategory ||
            fallback
        );
    }

    function mainVideoFolder() {
        return "videos/main";
    }

    function additionalVideoFolder(media, fallbackCategory = "") {
        const category = getVideoCategory(
            media,
            fallbackCategory
        );

        const tag = safeFolder(getTag(media));

        if (tag && category) {
            return `videos/additional/${tag}/${category}`;
        }

        if (tag) {
            return `videos/additional/${tag}`;
        }

        if (category) {
            return `videos/additional/${category}`;
        }

        return "videos/additional";
    }

    function mediaFolder(media, parentFolder = "", key = "") {

        if (
            key === "mainVideo" ||
            key === "mainProjectVideo" ||
            (media && media.isMainVideo === true)
        ) {
            return mainVideoFolder();
        }

        if (
            key === "additionalVideos" ||
            VIDEO_KEYS.includes(key) ||
            parentFolder.startsWith("videos")
        ) {
            return additionalVideoFolder(media, key);
        }

        if (COVER_KEYS.includes(key)) {
            return "images/cover";
        }

        if (
            parentFolder.startsWith("images") ||
            IMAGE_KEYS.includes(key)
        ) {
            return `images/screenshots/${safeFolder(getTag(media)) || "screenshots"}`;
        }

        return parentFolder || "files";
    }

    function directFolder(parentFolder = "", key = "") {

        if (COVER_KEYS.includes(key)) {
            return "images/cover";
        }

        if (
            key === "mainVideo" ||
            key === "mainProjectVideo"
        ) {
            return mainVideoFolder();
        }

        if (parentFolder.startsWith("images")) {
            return "images/screenshots";
        }

        if (parentFolder.startsWith("videos")) {
            return "videos/additional";
        }

        return parentFolder || "files";
    }

    function folderForKey(key, fallback = "files") {
        return IMAGE_FOLDERS[key] ||
            VIDEO_FOLDERS[key] ||
            DOWNLOAD_FOLDERS[key] ||
            (
                key === "projectImages"
                    ? "images"
                    : ["projectDownloads", "downloads"].includes(key)
                        ? "downloads"
                        : ["documents", "projectDocuments"].includes(key)
                            ? "documents/projectDocuments"
                            : fallback
            );
    }

    function isImageKey(key) {
        return IMAGE_KEYS.includes(key) ||
            COVER_KEYS.includes(key);
    }

    function isVideoKey(key) {
        return VIDEO_KEYS.includes(key) ||
            ["mainVideo", "mainProjectVideo"].includes(key);
    }

    function isDownloadKey(key) {
        return Object.prototype.hasOwnProperty.call(
            DOWNLOAD_FOLDERS,
            key
        );
    }

    function createFolders(zip) {
        [
            "images",
            "images/cover",
            "images/screenshots",

            "videos",
            "videos/main",
            "videos/additional",

            "downloads",
            "downloads/version-history",

            "documents",
            "documents/projectDocuments"
        ].forEach(path => {
            zip.folder(path);
        });
    }

    return Object.freeze({

        IMAGE_KEYS,
        VIDEO_KEYS,
        COVER_KEYS,

        IMAGE_FOLDERS,
        VIDEO_FOLDERS,
        DOWNLOAD_FOLDERS,

        getTag,
        safeFolder,
        getVideoCategory,

        mainVideoFolder,
        additionalVideoFolder,

        mediaFolder,
        directFolder,
        folderForKey,

        isImageKey,
        isVideoKey,
        isDownloadKey,

        createFolders

    });

})();
