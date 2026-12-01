
"use strict";

(() => {
    const S = window.ProjectSystem;

    if (!S) {
        throw new Error("Load 01-project-config.js first.");
    }

    const VIDEO_CATEGORIES = [
        "gameplayVideos",
        "developmentVideos",
        "technicalDemonstrations",
        "trailers",
        "others"
    ];

    const VIDEO_EXTENSIONS =
        /\.(mp4|webm|mov|avi|mkv|m4v|wmv|mpeg|mpg|ogv|3gp)(\?.*)?$/i;

    /* =====================================================
       HELPERS
    ===================================================== */

    function isFile(file) {
        return typeof File !== "undefined" && file instanceof File;
    }

    function isVideo(file) {
        const name = S.str(file?.name).toLowerCase();
        const type = S.str(file?.type).toLowerCase();

        return (
            type.startsWith("video/") ||
            VIDEO_EXTENSIONS.test(name)
        );
    }

    function isArchive(file) {
        return /\.(zip|7z|rar|tar|gz|bz2|xz)$/i.test(
            S.str(file?.name)
        );
    }

    function fileIdentity(file) {
        if (!file) return "";

        return [
            file.name,
            file.size,
            file.lastModified,
            file.type
        ].join("|");
    }

    function safeName(value, fallback) {
        return S.str(value)
            .trim()
            .replace(/[<>:"/\\|?*\x00-\x1F]/g, "-")
            .replace(/\s+/g, "-")
            .replace(/-+/g, "-") || fallback;
    }

    function getPath(video) {
        if (!video) return "";

        if (typeof video === "string") {
            return video;
        }

        return (
            video.path ||
            video.url ||
            video.src ||
            video.filePath ||
            video.downloadUrl ||
            video.href ||
            (typeof video.file === "string" ? video.file : "") ||
            ""
        );
    }

    function getVideoFile(video) {
        if (!video) return null;

        if (isFile(video.file)) return video.file;
        if (isFile(video.fileObject)) return video.fileObject;
        if (isFile(video.originalFile)) return video.originalFile;

        return null;
    }

    function getFileName(video, index) {
        const file = getVideoFile(video);

        if (file?.name) return file.name;

        const path = getPath(video);

        if (path) {
            try {
                const cleanPath = path.split("?")[0];
                const name = decodeURIComponent(
                    cleanPath.split("/").pop()
                );

                if (name && name.includes(".")) {
                    return name;
                }
            } catch (_) {}
        }

        return (
            video?.name ||
            video?.title ||
            `Video_${index + 1}.mp4`
        );
    }

    function hasVideoSource(video) {
        if (!video) return false;

        return Boolean(
            getVideoFile(video) ||
            getPath(video)
        );
    }

    /* =====================================================
       LIVE PROJECT VIDEO SOURCE

       ProjectState is read directly.

       Do not call ProjectVideosSection.getVideos()
       because it may dispatch another update event.
    ===================================================== */

    function getLiveVideoData() {
        const state = window.ProjectState || {};

        return (
            state.projectVideos ||
            state.videoData ||
            {
                mainVideo: state.mainVideo || null,
                additionalVideos: state.additionalVideos || []
            }
        );
    }

    function hasLiveProjectVideoData() {
        const data = getLiveVideoData();

        if (!data || typeof data !== "object") {
            return false;
        }

        return Boolean(
            data.mainVideo ||
            data.mainProjectVideo ||
            VIDEO_CATEGORIES.some(category =>
                Array.isArray(data[category])
            ) ||
            Array.isArray(data.additionalVideos)
        );
    }

    /* =====================================================
       SELECTED FILES

       Retains the original archive/download collection.

       Video file inputs are only used as a fallback when
       the Project Videos state is unavailable.
    ===================================================== */

    function collectSelectedFiles() {
        const result = {
            videos: [],
            archives: [],
            downloads: []
        };

        const seen = new Set();
        const root = S.container();

        if (!root) return result;

        root.querySelectorAll('input[type="file"]').forEach(input => {
            Array.from(input.files || []).forEach((file, index) => {
                const identity = fileIdentity(file);

                if (!identity || seen.has(identity)) return;

                seen.add(identity);

                const item = {
                    id: `${input.id || input.name || "file"}_${index + 1}`,
                    name: file.name,
                    type: file.type || "Unknown",
                    size: file.size,
                    sizeMB: +(file.size / 1048576).toFixed(2),
                    lastModified: file.lastModified,
                    inputId: input.id || "",
                    inputName: input.name || "",
                    accept: input.accept || "",
                    file
                };

                if (isVideo(file)) {
                    result.videos.push({
                        ...item,
                        category: "video"
                    });
                } else if (isArchive(file)) {
                    result.archives.push({
                        ...item,
                        category: "archive"
                    });
                } else {
                    result.downloads.push({
                        ...item,
                        category: "download"
                    });
                }
            });
        });

        const addDownloadFile = (file, id) => {
            if (!isFile(file)) return;

            const identity = fileIdentity(file);

            if (!identity || seen.has(identity)) return;

            seen.add(identity);
            result.downloads.push({
                id,
                name: file.name,
                type: file.type || "Unknown",
                size: file.size,
                sizeMB: +(file.size / 1048576).toFixed(2),
                lastModified: file.lastModified,
                file,
                category: "download"
            });
        };

        (window.ProjectState?.projectDownloads || []).forEach(
            (download, index) => {
                if (!download || typeof download !== "object") return;

                const id = download.id || `projectDownload_${index + 1}`;
                addDownloadFile(
                    download.fileData || download.mainDownload?.fileData,
                    `${id}_main`
                );

                const versions = Array.isArray(download.versions)
                    ? download.versions
                    : Object.values(download.versions || {});

                versions.forEach((version, versionIndex) => {
                    addDownloadFile(
                        version?.fileData || version?.file?.fileData ||
                            version?.download?.fileData,
                        `${id}_version_${versionIndex + 1}`
                    );
                });
            }
        );

        return result;
    }

    /* =====================================================
       ORIGINAL VIDEO ELEMENT COLLECTION
    ===================================================== */

    function videoElementInformation(el, index) {
        const parent = el.closest(
            "[data-video-title], [data-video-tag], " +
            "[data-video-category], [data-main-video], " +
            "[data-is-main-video]"
        ) || el;

        const data = parent.dataset || {};

        const sourceElements = Array.from(
            el.querySelectorAll("source")
        );

        const sources = sourceElements
            .map(source => ({
                src:
                    source.src ||
                    source.getAttribute("src") ||
                    "",
                type: source.type || "",
                media: source.media || ""
            }))
            .filter(source => source.src);

        const source =
            el.currentSrc ||
            el.src ||
            el.getAttribute("src") ||
            sources[0]?.src ||
            "";

        if (!source) return null;

        const title =
            data.videoTitle ||
            data.title ||
            el.dataset.videoTitle ||
            el.getAttribute("title") ||
            el.getAttribute("aria-label") ||
            `Video ${index + 1}`;

        const tag =
            data.videoTag ||
            data.additionalTag ||
            data.tag ||
            el.dataset.videoTag ||
            "";

        const videoCategory =
            data.videoCategory ||
            data.category ||
            el.dataset.videoCategory ||
            "";

        const isMain =
            data.mainVideo === "true" ||
            data.isMainVideo === "true" ||
            el.dataset.mainVideo === "true" ||
            el.id === "mainVideo" ||
            parent.id === "mainVideo";

        return {
            id: el.id || `pageVideo_${index + 1}`,
            element: "video",
            name: title,
            title,
            path: source,
            url: source,
            src: source,
            currentSrc: el.currentSrc || "",
            elementSrc: el.src || "",
            attributeSrc: el.getAttribute("src") || "",
            videoTag: tag,
            videoCategory,
            isMainVideo: isMain,
            isAdditional: !isMain && Boolean(tag),
            file: null,
            type: el.getAttribute("type") || "",
            poster: el.poster || el.getAttribute("poster") || "",
            duration: Number.isFinite(el.duration)
                ? el.duration
                : null,
            currentTime: el.currentTime || 0,
            readyState: el.readyState || 0,
            networkState: el.networkState || 0,
            paused: el.paused,
            ended: el.ended,
            videoWidth: el.videoWidth || 0,
            videoHeight: el.videoHeight || 0,
            sources,
            status: el.readyState >= 2 ? "LOADED" : "LOADING",
            loaded: el.readyState >= 2
        };
    }

    /* =====================================================
       ORIGINAL FILE INFORMATION
    ===================================================== */

    function videoFileInformation(item, index) {
        const input = item.inputId
            ? document.getElementById(item.inputId)
            : null;

        const data = input?.dataset || {};

        const parent = input?.closest(
            "[data-video-title], [data-video-tag], " +
            "[data-video-category], [data-main-video]"
        );

        const parentData = parent?.dataset || {};

        const title =
            data.videoTitle ||
            parentData.videoTitle ||
            item.file.name;

        const tag =
            data.videoTag ||
            data.additionalTag ||
            parentData.videoTag ||
            parentData.additionalTag ||
            data.tag ||
            "";

        const videoCategory =
            data.videoCategory ||
            parentData.videoCategory ||
            data.category ||
            parentData.category ||
            "";

        const isMain =
            data.mainVideo === "true" ||
            data.isMainVideo === "true" ||
            parentData.mainVideo === "true" ||
            parentData.isMainVideo === "true";

        return {
            id: item.id || `selectedVideo_${index + 1}`,
            element: "file",
            name: item.file.name,
            title,
            path: "",
            url: "",
            src: "",
            videoTag: tag,
            videoCategory,
            isMainVideo: isMain,
            isAdditional: !isMain && Boolean(tag),
            file: item.file,
            type: item.file.type,
            size: item.file.size,
            lastModified: item.file.lastModified,
            inputId: item.inputId,
            inputName: item.inputName,
            status: "SELECTED",
            loaded: true
        };
    }

    /* =====================================================
       VIDEO LINKS
    ===================================================== */

    function collectVideoLinks() {
        const root = S.container();
        if (!root) return [];

        const result = [];
        const seen = new Set();

        root.querySelectorAll("a[href]").forEach((el, index) => {
            const href = el.href || "";

            if (!VIDEO_EXTENSIONS.test(href)) return;
            if (seen.has(href)) return;

            seen.add(href);

            const parent = el.closest(
                "[data-video-title], [data-video-tag], " +
                "[data-video-category], [data-main-video]"
            ) || el;

            const data = parent.dataset || {};

            result.push({
                id: el.id || `videoLink_${index + 1}`,
                element: "link",
                name:
                    el.getAttribute("download") ||
                    el.textContent.trim() ||
                    `Video ${index + 1}`,
                title:
                    data.videoTitle ||
                    el.textContent.trim() ||
                    `Video ${index + 1}`,
                path: href,
                url: href,
                src: href,
                videoTag: data.videoTag || data.tag || "",
                videoCategory:
                    data.videoCategory || data.category || "",
                isMainVideo:
                    data.mainVideo === "true" ||
                    data.isMainVideo === "true",
                isAdditional: Boolean(data.videoTag || data.tag),
                file: null,
                type: "",
                status: "LINK",
                loaded: true
            });
        });

        return result;
    }

    /* =====================================================
       LIVE STATE VIDEO INFORMATION

       Reads main video and additional category arrays.
    ===================================================== */

    function collectStateVideos() {
        const data = getLiveVideoData();
        const result = [];

        if (!data || typeof data !== "object") {
            return result;
        }

        const main =
            data.mainVideo ||
            data.mainProjectVideo ||
            null;

        if (main) {
            result.push({
                ...main,
                id: main.id || "mainVideo",
                isMainVideo: true,
                isAdditional: false,
                videoCategory: "mainVideo",
                category: "mainVideo"
            });
        }

        VIDEO_CATEGORIES.forEach(category => {
            const videos = Array.isArray(data[category])
                ? data[category]
                : [];

            videos.forEach((video, index) => {
                if (!video) return;

                result.push({
                    ...video,
                    id: video.id || `${category}_${index + 1}`,
                    isMainVideo: false,
                    isAdditional: true,
                    videoTag:
                        video.videoTag ||
                        video.tags ||
                        "",
                    videoCategory: category,
                    category
                });
            });
        });

        if (Array.isArray(data.additionalVideos)) {
            data.additionalVideos.forEach((video, index) => {
                if (!video) return;

                const category = VIDEO_CATEGORIES.includes(
                    video.category
                )
                    ? video.category
                    : "gameplayVideos";

                result.push({
                    ...video,
                    id: video.id || `additionalVideo_${index + 1}`,
                    isMainVideo: false,
                    isAdditional: true,
                    videoTag:
                        video.videoTag ||
                        video.tags ||
                        "",
                    videoCategory: category,
                    category
                });
            });
        }

        return result;
    }

    /* =====================================================
       VIDEO STRUCTURE

       If Project Videos state exists, it is the ONLY
       video source. This prevents preview HTML and file
       inputs from creating duplicate entries.

       If state is unavailable, the original HTML-based
       collector is retained as a fallback.
    ===================================================== */

    function collectStructure(selectedFiles) {
        const root = S.container();

        const result = {
            root: "videos/",
            mainVideo: [],
            additional: {},
            categories: {},
            collections: {},
            allVideos: [],
            total: 0
        };

        if (!root) return result;

        const candidates = [];
        const counters = new Map();

        const useProjectState = hasLiveProjectVideoData();

        if (useProjectState) {
            collectStateVideos().forEach(video => {
                candidates.push({
                    ...video,
                    element: "project-state"
                });
            });
        } else {
            root.querySelectorAll("video").forEach((el, index) => {
                const video = videoElementInformation(el, index);

                if (video) candidates.push(video);
            });

            (selectedFiles || []).forEach((item, index) => {
                candidates.push(
                    videoFileInformation(item, index)
                );
            });

            collectVideoLinks().forEach(video => {
                candidates.push(video);
            });
        }

        /*
           Remove duplicate entries.
           Prefer file identity, then path, then stable ID.
        */

        const seen = new Set();

        candidates.forEach((video, index) => {
            if (!video || !hasVideoSource(video)) return;

            const file = getVideoFile(video);
            const path = getPath(video);

            const identity = file
                ? `FILE:${fileIdentity(file)}`
                : `PATH:${path}`;

            if (!identity || seen.has(identity)) return;

            seen.add(identity);

            const tag = S.str(
                video.videoTag ||
                video.tags ||
                ""
            ).trim();

            const videoCategory = S.str(
                video.videoCategory ||
                video.category ||
                ""
            ).trim();

            const safeTag = safeName(tag, "");
            const safeCategory = safeName(videoCategory, "");

            let folder = "videos/additional/";

            if (video.isMainVideo) {
                folder = "videos/mainVideo/";
            } else if (safeTag && safeCategory) {
                folder =
                    `videos/additional/${safeTag}/${safeCategory}/`;
            } else if (safeTag) {
                folder = `videos/additional/${safeTag}/`;
            } else if (safeCategory) {
                folder = `videos/${safeCategory}/`;
            }

            const number = (counters.get(folder) || 0) + 1;
            counters.set(folder, number);

            const name =
                getFileName(video, index) ||
                `Video_${number}.mp4`;

            const title = S.str(
                video.title ||
                video.name ||
                name
            ).trim();

            const extension =
                S.extension(file?.name || name) ||
                S.mimeExtension(file?.type || video.type) ||
                ".mp4";

            const base = safeName(
                title.replace(/\.[a-z0-9]+$/i, ""),
                `Video_${number}`
            );

            const entry = {
                ...video,

                id: video.id || `video_${index + 1}`,

                identity,

                name,

                title,

                path,

                url: path,

                src: path,

                file: file || null,

                type: file?.type || video.type || "",

                size: file?.size || video.size || 0,

                lastModified:
                    file?.lastModified ||
                    video.lastModified ||
                    null,

                videoTag: tag,

                tags: video.tags || tag,

                videoCategory,

                videoType: video.isMainVideo
                    ? "mainVideo"
                    : "additional",

                isMainVideo: Boolean(video.isMainVideo),

                isAdditional: !video.isMainVideo,

                exportPath: folder,

                exportFileName: `${base}${extension}`,

                exportFullPath: `${folder}${base}${extension}`,

                exportNumber: number
            };

            result.allVideos.push(entry);

            if (entry.isMainVideo) {
                result.mainVideo.push(entry);
            } else {
                (result.collections[folder] ||= []).push(entry);

                if (tag) {
                    (result.additional[tag] ||= []).push(entry);
                }

                if (videoCategory) {
                    (result.categories[videoCategory] ||= []).push(entry);
                }

                if (VIDEO_CATEGORIES.includes(videoCategory)) {
                    (result[videoCategory] ||= []).push(entry);
                }
            }
        });

        result.total = result.allVideos.length;

        return result;
    }

    /* =====================================================
       MAIN COLLECT FUNCTION

       Keeps the original return structure:
       files, selectedFiles, previews, structure, total.
    ===================================================== */

    function collect() {
        const selected = collectSelectedFiles();

        const structure = collectStructure(selected.videos);

        const videoFiles = structure.allVideos.map(video => ({
            id: video.id,
            name: video.name,
            title: video.title,
            file: video.file,
            type: video.type || "",
            size: video.size || 0,
            lastModified: video.lastModified || null,
            path: video.path,
            url: video.url,
            tags: video.tags || "",
            videoTag: video.videoTag || "",
            description: video.description || "",
            category: video.category || "",
            videoCategory: video.videoCategory || "",
            isMainVideo: Boolean(video.isMainVideo),
            isAdditional: Boolean(video.isAdditional),
            exportPath: video.exportPath,
            exportFileName: video.exportFileName,
            exportFullPath: video.exportFullPath
        }));

        const previews = structure.allVideos.map((video, index) => ({
            id: video.id || `video_${index + 1}`,
            name: video.title || video.name || `Video ${index + 1}`,
            title: video.title || video.name || "",
            src: video.path || video.url || video.src || "",
            path: video.path || "",
            poster: video.poster || "",
            duration: video.duration ?? null,
            currentTime: video.currentTime ?? 0,
            readyState: video.readyState ?? 0,
            networkState: video.networkState ?? 0,
            status: video.status || "SELECTED",
            loaded: Boolean(video.loaded),
            isMainVideo: Boolean(video.isMainVideo),
            isAdditional: Boolean(video.isAdditional),
            videoCategory: video.videoCategory || "",
            videoTag: video.videoTag || "",
            description: video.description || "",
            exportPath: video.exportPath || "",
            exportFileName: video.exportFileName || "",
            exportFullPath: video.exportFullPath || ""
        }));

        return {
            files: videoFiles,
            selectedFiles: selected.videos,
            previews,
            structure,
            total: structure.total
        };
    }

    /* =====================================================
       ARCHIVES
    ===================================================== */

    function collectArchives() {
        const selected = collectSelectedFiles();

        return {
            files: selected.archives,
            total: selected.archives.length
        };
    }

    /* =====================================================
       DOWNLOADS
    ===================================================== */

    function collectDownloads() {
        const selected = collectSelectedFiles();
        const root = S.container();

        const links = [];
        const seen = new Set();

        if (root) {
            root.querySelectorAll("a[download]").forEach((el, index) => {
                if (!el.isConnected) return;

                const href = el.href || "";

                const name =
                    el.getAttribute("download") ||
                    el.textContent.trim() ||
                    `Download ${index + 1}`;

                const key = `${name}|${href}`;

                if (!href || seen.has(key)) return;

                seen.add(key);

                links.push({
                    id: el.id || `download_${index + 1}`,
                    name,
                    href,
                    download: true,
                    type: "download"
                });
            });
        }

        return {
            files: selected.downloads,
            links,
            total: selected.downloads.length + links.length
        };
    }

    /* =====================================================
       LIVE REFRESH
    ===================================================== */

    let refreshScheduled = false;
    let lastCollectionJSON = "";

    function refresh() {
        if (refreshScheduled) return;

        refreshScheduled = true;

        queueMicrotask(() => {
            refreshScheduled = false;

            const result = collect();

            window.ProjectVideoCollection = result;

            /*
               Avoid sending duplicate update events when
               the collection has not actually changed.
            */

            const signature = JSON.stringify({
                total: result.total,
                videos: result.files.map(video => ({
                    id: video.id,
                    name: video.name,
                    title: video.title,
                    path: video.path,
                    category: video.videoCategory,
                    tag: video.videoTag,
                    description: video.description,
                    size: video.size,
                    exportFullPath: video.exportFullPath
                }))
            });

            if (signature === lastCollectionJSON) {
                return;
            }

            lastCollectionJSON = signature;

            document.dispatchEvent(
                new CustomEvent("projectVideoCollectionUpdated", {
                    detail: result
                })
            );

            console.log(
                "[VIDEO COLLECTOR] Collection updated:",
                {
                    total: result.total,
                    main: result.structure.mainVideo.length,
                    additional:
                        result.total -
                        result.structure.mainVideo.length
                }
            );
        });
    }

    /* =====================================================
       VIDEO SECTION EVENTS
    ===================================================== */

    document.addEventListener(
        "projectVideosUpdated",
        refresh
    );

    document.addEventListener(
        "projectVideosImported",
        refresh
    );

    document.addEventListener(
        "projectVideoCollectionRequested",
        refresh
    );

    /* =====================================================
       LIVE INPUT CHANGES
    ===================================================== */

    const root = S.container();

    if (root) {
        root.addEventListener("input", event => {
            if (
                event.target.closest("#projectVideosSection") &&
                (
                    event.target.matches("input") ||
                    event.target.matches("textarea") ||
                    event.target.matches("select")
                )
            ) {
                refresh();
            }
        });

        root.addEventListener("change", event => {
            if (
                event.target.closest("#projectVideosSection")
            ) {
                refresh();
            }
        });

        root.addEventListener("click", event => {
            if (
                event.target.closest("#projectVideosSection")
            ) {
                queueMicrotask(refresh);
            }
        });
    }

    /* =====================================================
       DOM OBSERVER

       Watches the video cards for additions/removals.
    ===================================================== */

    let videoObserver = null;

    function startVideoObserver() {
        const container = S.container();

        if (!container || typeof MutationObserver === "undefined") {
            return;
        }

        const videoArea =
            container.querySelector("#projectVideosSection") ||
            container.querySelector("#additionalVideoPreviews");

        if (!videoArea) return;

        if (videoObserver) {
            videoObserver.disconnect();
        }

        videoObserver = new MutationObserver(() => {
            refresh();
        });

        videoObserver.observe(videoArea, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: [
                "src",
                "title",
                "data-video-title",
                "data-video-tag",
                "data-video-category"
            ]
        });
    }

    /* =====================================================
       PUBLIC API
    ===================================================== */

    window.ProjectVideoLoader = Object.freeze({
        collect,
        collectSelectedFiles,
        collectStructure,
        collectArchives,
        collectDownloads,
        collectLiveVideos: collectStateVideos,
        refresh,
        getVideos: collectStateVideos
    });

    /* =====================================================
       INITIAL COLLECTION
    ===================================================== */

    startVideoObserver();

    refresh();

    console.log(
        "[VIDEO COLLECTOR] Initialized with live updates."
    );

})();
