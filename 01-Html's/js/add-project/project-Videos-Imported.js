
"use strict";

/* =====================================================
   PROJECT VIDEO IMPORTER

   RESPONSIBILITIES:

   01. Receive JSON file from Project Import Manager.
   02. Read JSON independently.
   03. Extract project video information.
   04. Extract main project video.
   05. Extract gameplay videos.
   06. Extract development videos.
   07. Extract technical demonstrations.
   08. Extract trailers.
   09. Extract other videos.
   10. Preserve video information.
   11. Support videos without actual files.
   12. Import videos into Section 04.
   13. Update ProjectState through Section 04.
   14. Return import results to Import Manager.

   DOES NOT IMPORT:
   - Ordinary project information.
   - Project images.
   - Project downloads.

   CONTROLLED BY:
   ProjectImport (Import Manager)
===================================================== */

window.ProjectVideoImporter = (() => {

    let initialized = false;
    let lastVideoData = null;

    /* =====================================================
       01. VIDEO COLLECTIONS
    ===================================================== */

    const VIDEO_COLLECTIONS = [
        "gameplayVideos",
        "developmentVideos",
        "technicalDemonstrations",
        "trailers",
        "others"
    ];

    /* =====================================================
       02. DEBUG
    ===================================================== */

    function debug(type, message, details = null) {

        if (
            window.DebugController &&
            typeof window.DebugController[type] === "function"
        ) {

            window.DebugController[type](
                "VIDEO IMPORTER",
                message,
                details
            );

        } else {

            console.log(
                "[VIDEO IMPORTER]",
                message,
                details || ""
            );

        }

    }

    /* =====================================================
       03. EXTRACT VIDEO DATA

       SUPPORTS:
       projectVideos
       videoData
       videos
       VIDEO COLLECTIONS AT JSON ROOT
    ===================================================== */

    function extractVideoData(data) {

        if (
            !data ||
            typeof data !== "object" ||
            Array.isArray(data)
        ) {
            throw new Error("INVALID PROJECT JSON.");
        }

        const videoData =
            data.projectVideos ||
            data.videoData ||
            data.videos ||
            data;

        if (
            !videoData ||
            typeof videoData !== "object" ||
            Array.isArray(videoData)
        ) {
            throw new Error("PROJECT VIDEO DATA IS INVALID.");
        }

        const result = {
            mainVideo: null,
            gameplayVideos: [],
            developmentVideos: [],
            technicalDemonstrations: [],
            trailers: [],
            others: []
        };

        /* =================================================
           MAIN VIDEO
        ================================================= */

        result.mainVideo =
            videoData.mainVideo ||
            videoData.mainProjectVideo ||
            videoData.projectVideo ||
            videoData.main ||
            null;

        /* =================================================
           ADDITIONAL VIDEO COLLECTIONS
        ================================================= */

        VIDEO_COLLECTIONS.forEach(category => {

            const collection = videoData[category];

            if (Array.isArray(collection)) {

                result[category] = collection.filter(video => {
                    return video !== null &&
                           typeof video === "object" &&
                           !Array.isArray(video);
                });

            }

        });

        /* =================================================
           ADDITIONAL VIDEOS ARRAY

           SUPPORTS:
           additionalVideos
           additionalProjectVideos
        ================================================= */

        const additionalVideos =
            videoData.additionalVideos ||
            videoData.additionalProjectVideos ||
            [];

        if (Array.isArray(additionalVideos)) {

            additionalVideos.forEach(video => {

                if (
                    !video ||
                    typeof video !== "object" ||
                    Array.isArray(video)
                ) {
                    return;
                }

                const category = VIDEO_COLLECTIONS.includes(
                    video.category
                )
                    ? video.category
                    : "gameplayVideos";

                result[category].push(video);

            });

        }

        return result;
    }

    /* =====================================================
       04. COUNT VIDEO COLLECTIONS
    ===================================================== */

    function countVideos(data) {

        const counts = {};

        let total = 0;

        VIDEO_COLLECTIONS.forEach(category => {

            counts[category] = data[category].length;

            total += counts[category];

        });

        return {
            mainVideo: data.mainVideo ? 1 : 0,
            additionalVideos: total,
            collections: counts
        };

    }

    /* =====================================================
       05. CHECK SECTION 04
    ===================================================== */

    function checkVideoSection() {

        const section = window.ProjectVideosSection;

        if (!section) {

            return {
                connected: false,
                message: "PROJECT VIDEOS SECTION DOES NOT EXIST."
            };

        }

        if (typeof section.importVideos !== "function") {

            return {
                connected: false,
                message: "SECTION 04 IMPORT FUNCTION IS MISSING."
            };

        }

        return {
            connected: true,
            message: "SECTION 04 CONNECTED."
        };

    }

    /* =====================================================
       06. IMPORT EXTRACTED VIDEO DATA

       SENDS DATA TO SECTION 04.
    ===================================================== */

    function importVideoData(videoData) {

        const connection = checkVideoSection();

        if (!connection.connected) {

            throw new Error(connection.message);

        }

        const result =
            window.ProjectVideosSection.importVideos(videoData);

        if (!result || result.success !== true) {

            throw new Error(
                "SECTION 04 FAILED TO IMPORT VIDEO DATA."
            );

        }

        lastVideoData = videoData;

        return {
            success: true,
            sectionConnected: true,
            counts: countVideos(videoData)
        };

    }

    async function importZipData(data, resolveFile) {

        if (typeof resolveFile !== "function") {
            throw new Error("ZIP video resolver is unavailable.");
        }

        const videoData = extractVideoData(data);
        const missingFiles = [];

        const hydrateVideo = async video => {
            if (!video || typeof video !== "object") {
                return video;
            }

            const path = typeof video.file === "string"
                ? video.file
                : video.path || video.url || video.src || "";

            if (!path) {
                return video;
            }

            const file = await resolveFile(path);

            if (!file) {
                missingFiles.push(path);
                return { ...video, file: null, path: "" };
            }

            return {
                ...video,
                file,
                path: URL.createObjectURL(file)
            };
        };

        videoData.mainVideo = await hydrateVideo(videoData.mainVideo);

        for (const category of VIDEO_COLLECTIONS) {
            videoData[category] = await Promise.all(
                videoData[category].map(hydrateVideo)
            );
        }

        return {
            ...importVideoData(videoData),
            missingFiles: Array.from(new Set(missingFiles))
        };
    }

    /* =====================================================
       07. READ AND IMPORT JSON FILE

       CALLED BY PROJECT IMPORT MANAGER.

       THIS IMPORTER READS THE SAME JSON FILE
       INDEPENDENTLY FROM THE INFORMATION IMPORTER.
    ===================================================== */

    function importFile(file) {

        return new Promise((resolve, reject) => {

            if (!file) {

                reject(
                    new Error("NO JSON FILE PROVIDED.")
                );

                return;

            }

            if (
                !file.name ||
                !file.name.toLowerCase().endsWith(".json")
            ) {

                reject(
                    new Error("INVALID FILE TYPE. EXPECTED JSON.")
                );

                return;

            }

            const reader = new FileReader();

            reader.onload = () => {

                try {

                    /* READ JSON */

                    let jsonData;

                    try {

                        jsonData = JSON.parse(reader.result);

                    } catch (error) {

                        throw new Error(
                            "INVALID JSON: " + error.message
                        );

                    }

                    /* EXTRACT VIDEO INFORMATION */

                    const videoData =
                        extractVideoData(jsonData);

                    /* IMPORT INTO SECTION 04 */

                    const result =
                        importVideoData(videoData);

                    /* REPORT */

                    const report = {

                        success: true,

                        message: "VIDEO IMPORT COMPLETED.",

                        projectTitle:
                            jsonData.projectTitle ||
                            jsonData.title ||
                            "Unknown Project",

                        counts: result.counts,

                        sectionConnected: true

                    };

                    debug(
                        "success",
                        "VIDEO IMPORT COMPLETED.",
                        report
                    );

                    resolve({

                        success: true,

                        report: report,

                        videoData: videoData

                    });

                } catch (error) {

                    lastVideoData = null;

                    debug(
                        "error",
                        "VIDEO IMPORT FAILED.",
                        error
                    );

                    reject(error);

                }

            };

            reader.onerror = () => {

                reject(
                    new Error("COULD NOT READ THE PROJECT JSON FILE.")
                );

            };

            reader.readAsText(file);

        });

    }

    /* =====================================================
       08. GET IMPORTED VIDEO DATA
    ===================================================== */

    function getVideos() {

        return lastVideoData;

    }

    /* =====================================================
       09. GET IMPORT STATUS
    ===================================================== */

    function getStatus() {

        return {
            initialized: initialized,
            section: checkVideoSection(),
            imported: lastVideoData !== null
        };

    }

    /* =====================================================
       10. INITIALIZE
    ===================================================== */

    function initialize() {

        if (initialized) return;

        initialized = true;

        debug(
            "success",
            "VIDEO IMPORTER INITIALIZED."
        );

        const connection = checkVideoSection();

        debug(
            connection.connected ? "success" : "error",
            connection.message
        );

    }

    /* =====================================================
       11. PUBLIC API
    ===================================================== */

    return Object.freeze({

        initialize,

        importFile,

        extractVideoData,

        importVideoData,

        importZipData,

        getVideos,

        getStatus

    });

})();

/* =====================================================
   INITIALIZE VIDEO IMPORTER
===================================================== */

window.ProjectVideoImporter.initialize();
