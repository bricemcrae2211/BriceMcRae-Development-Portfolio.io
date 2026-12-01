
"use strict";

window.ProjectVideoExporter = (() => {

    // ==================================================
    // 01. MAIN VIDEO IDENTIFICATION
    // ==================================================

    function isMainVideo(video) {

        if (!video || typeof video !== "object") {
            return false;
        }

        return (
            video.isMainVideo === true ||
            video.id === "mainVideo" ||
            video.id === "mainProjectVideo"
        );
    }

    // ==================================================
    // 02. REMOVE MAIN VIDEOS FROM COLLECTIONS
    // ==================================================

    function cleanAdditionalVideos(videos) {

        if (!Array.isArray(videos)) {
            return [];
        }

        return videos.filter(video => {

            return (
                video &&
                typeof video === "object" &&
                !isMainVideo(video)
            );

        });
    }

    // ==================================================
    // 03. FIND MAIN VIDEO
    // ==================================================

    function findMainVideo(original, state, originalVideos, stateVideos) {

        const candidates = [

            // Current section data.
            getSectionMainVideo(),

            // Current state.
            stateVideos.mainVideo,
            stateVideos.mainProjectVideo,
            state.mainVideo,
            state.mainProjectVideo,

            // Original project data.
            originalVideos.mainVideo,
            originalVideos.mainProjectVideo,
            original.mainVideo,
            original.mainProjectVideo

        ];

        for (const candidate of candidates) {

            if (
                candidate &&
                typeof candidate === "object" &&
                !Array.isArray(candidate)
            ) {

                return {
                    ...candidate,
                    id: "mainVideo",
                    isMainVideo: true
                };
            }
        }

        return null;
    }

    // ==================================================
    // 04. GET SECTION MAIN VIDEO
    // ==================================================

    function getSectionMainVideo() {

        const section = window.ProjectVideosSection;

        if (
            !section ||
            typeof section.getMainVideo !== "function"
        ) {
            return null;
        }

        const video = section.getMainVideo();

        if (
            !video ||
            typeof video !== "object" ||
            Array.isArray(video)
        ) {
            return null;
        }

        return video;
    }

    // ==================================================
    // 05. COLLECT VIDEO DATA
    // ==================================================

    function collect(original = {}, state = {}) {

        const originalVideos =
            original.projectVideos ||
            original.videoData ||
            {};

        const stateVideos =
            state.projectVideos ||
            state.videoData ||
            {};

        // Build a new object.
        // Do not modify the original project data.
        const videos = {
            ...originalVideos,
            ...stateVideos
        };

        const structure = window.ProjectExportStructure;

        if (!structure || !Array.isArray(structure.VIDEO_KEYS)) {

            throw new Error(
                "ProjectExportStructure.VIDEO_KEYS is missing."
            );
        }

        // ==================================================
        // 06. COLLECT VIDEO COLLECTIONS
        // ==================================================

        structure.VIDEO_KEYS.forEach(key => {

            if (
                key === "mainVideo" ||
                key === "mainProjectVideo"
            ) {
                return;
            }

            if (stateVideos[key] !== undefined) {

                videos[key] = stateVideos[key];

            } else if (state[key] !== undefined) {

                videos[key] = state[key];

            } else if (
                originalVideos[key] === undefined &&
                original[key] !== undefined
            ) {

                videos[key] = original[key];

            }

        });

        // ==================================================
        // 07. COLLECT SECTION DATA
        // ==================================================

        const section = window.ProjectVideosSection;

        if (section) {

            if (typeof section.getVideos === "function") {

                const sectionVideos =
                    section.getVideos() || {};

                Object.keys(sectionVideos).forEach(key => {

                    if (
                        key === "mainVideo" ||
                        key === "mainProjectVideo"
                    ) {
                        return;
                    }

                    videos[key] = sectionVideos[key];

                });
            }

            if (
                typeof section.getAdditionalVideos === "function"
            ) {

                const additional = section.getAdditionalVideos();

                if (additional !== undefined) {
                    videos.additionalVideos = additional;
                }
            }
        }

        // ==================================================
        // 08. COLLECT MAIN VIDEO SEPARATELY
        // ==================================================

        const mainVideo = findMainVideo(
            original,
            state,
            originalVideos,
            stateVideos
        );

        // Remove alternate main-video property.
        delete videos.mainProjectVideo;

        if (mainVideo) {

            videos.mainVideo = mainVideo;

        } else {

            delete videos.mainVideo;
        }

        // ==================================================
        // 09. CLEAN ALL ADDITIONAL COLLECTIONS
        // ==================================================

        structure.VIDEO_KEYS.forEach(key => {

            if (
                key === "mainVideo" ||
                key === "mainProjectVideo"
            ) {
                return;
            }

            videos[key] = cleanAdditionalVideos(
                videos[key]
            );

        });

        // ==================================================
        // 10. FINAL MAIN VIDEO VALIDATION
        // ==================================================

        if (videos.mainVideo) {

            videos.mainVideo = {
                ...videos.mainVideo,
                id: "mainVideo",
                isMainVideo: true
            };

            // Verify main video is not inside any collection.
            structure.VIDEO_KEYS.forEach(key => {

                if (
                    key === "mainVideo" ||
                    key === "mainProjectVideo"
                ) {
                    return;
                }

                videos[key] = cleanAdditionalVideos(
                    videos[key]
                );

            });

        }

        // ==================================================
        // 11. DEBUG
        // ==================================================

        if (window.ProjectExportUtils) {

            window.ProjectExportUtils.debug(
                "info",
                "[VIDEO COLLECTOR] VIDEO DATA COLLECTED.",
                {
                    hasMainVideo: !!videos.mainVideo,

                    mainVideo: videos.mainVideo
                        ? {
                            id: videos.mainVideo.id,
                            name: videos.mainVideo.name,
                            file: videos.mainVideo.file,
                            path: videos.mainVideo.path
                        }
                        : null,

                    collections: structure.VIDEO_KEYS.reduce(
                        (result, key) => {

                            if (
                                key !== "mainVideo" &&
                                key !== "mainProjectVideo"
                            ) {

                                result[key] = Array.isArray(videos[key])
                                    ? videos[key].length
                                    : 0;

                            }

                            return result;

                        },
                        {}
                    )
                }
            );
        }

        return videos;
    }

    // ==================================================
    // 12. PUBLIC API
    // ==================================================

    return Object.freeze({

        collect,

        isMainVideo,

        cleanAdditionalVideos

    });

})();
