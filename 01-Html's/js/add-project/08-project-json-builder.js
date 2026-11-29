
"use strict";

/* =========================================================
   PROJECT JSON BUILDER

   PURPOSE:

   01. Build project.json automatically.
   02. Preserve ALL collected project information.
   03. Include ALL form fields.
   04. Include ALL uploaded images.
   05. Include ALL uploaded videos.
   06. Include ALL uploaded downloads.
   07. Preserve GitHub folder paths.
   08. Preserve video categories and tags.
   09. Include download links.
   10. Include save report.
   11. Remove File and Blob objects.
   12. Verify JSON can be serialized.

   OUTPUT:
   Complete project.json object.

========================================================= */

(() => {

    /* =====================================================
       SYSTEM ACCESS
    ===================================================== */

    const S = window.ProjectSystem;

    if (!S) {
        throw new Error(
            "PROJECT JSON BUILDER ERROR: ProjectSystem is missing."
        );
    }


    /* =====================================================
       SAFE ARRAY
    ===================================================== */

    function array(value) {

        return Array.isArray(value)
            ? value
            : [];
    }


    /* =====================================================
       SAFE OBJECT
    ===================================================== */

    function object(value) {

        return value &&
            typeof value === "object" &&
            !Array.isArray(value)
                ? value
                : {};
    }


    /* =====================================================
       CLEAN JSON DATA

       Removes File, Blob, preview URLs and circular
       references without removing normal project data.
    ===================================================== */

    function clean(value, seen = new WeakSet()) {

        if (
            value === null ||
            value === undefined
        ) {
            return value;
        }

        if (typeof value !== "object") {
            return value;
        }

        if (
            (typeof File !== "undefined" && value instanceof File) ||
            (typeof Blob !== "undefined" && value instanceof Blob)
        ) {
            return undefined;
        }

        if (seen.has(value)) {
            return undefined;
        }

        seen.add(value);

        if (Array.isArray(value)) {

            const result = [];

            for (const item of value) {

                const cleaned = clean(item, seen);

                if (cleaned !== undefined) {
                    result.push(cleaned);
                }
            }

            seen.delete(value);

            return result;
        }

        const result = {};

        for (const [key, item] of Object.entries(value)) {

            if (
                [
                    "preview",
                    "previewURL",
                    "objectURL",
                    "fileData",
                    "base64",
                    "dataURL"
                ].includes(key)
            ) {
                continue;
            }

            const cleaned = clean(item, seen);

            if (cleaned !== undefined) {
                result[key] = cleaned;
            }
        }

        seen.delete(value);

        return result;
    }


    /* =====================================================
       FILE INFORMATION

       Supports uploaded file records.
    ===================================================== */

    function fileInformation(files) {

        return array(files).map((file, index) => {

            const item = object(file);

            return {

                index: index + 1,

                name:
                    item.name ||
                    item.fileName ||
                    `File ${index + 1}`,

                path:
                    item.path ||
                    item.githubPath ||
                    item.uploadPath ||
                    "",

                url:
                    item.url ||
                    item.downloadUrl ||
                    item.html_url ||
                    "",

                size:
                    item.size ||
                    0,

                type:
                    item.mimeType ||
                    item.type ||
                    "",

                sha:
                    item.sha ||
                    "",

                uploadStatus:
                    item.success === false
                        ? "FAILED"
                        : "UPLOADED"
            };
        });
    }


    /* =====================================================
       BUILD IMAGE INFORMATION
    ===================================================== */

    function buildImages(uploadedImages) {

        const images = fileInformation(uploadedImages);

        const cover = images.find(item =>
            /cover/i.test(item.path)
        );

        const screenshots = images.filter(item =>
            /screenshot/i.test(item.path)
        );

        return {

            cover: cover?.path || "",

            coverURL: cover?.url || "",

            screenshots: screenshots.map(item => ({
                name: item.name,
                path: item.path,
                url: item.url,
                size: item.size,
                type: item.type
            })),

            allImages: images,

            total: images.length,

            totalScreenshots: screenshots.length
        };
    }


    /* =====================================================
       BUILD VIDEO INFORMATION
    ===================================================== */

    function buildVideos(uploadedVideos) {

        return array(uploadedVideos).map((video, index) => {

            const item = object(video);

            return {

                index: index + 1,

                name:
                    item.name ||
                    item.fileName ||
                    `Video ${index + 1}`,

                path:
                    item.path ||
                    item.githubPath ||
                    item.uploadPath ||
                    "",

                url:
                    item.url ||
                    item.downloadUrl ||
                    item.html_url ||
                    "",

                size:
                    item.size || 0,

                type:
                    item.mimeType ||
                    item.type ||
                    "",

                videoTag:
                    item.videoTag || "",

                videoCategory:
                    item.videoCategory || "",

                sourceKey:
                    item.sourceKey || "",

                isMainVideo:
                    item.isMainVideo === true,

                isAdditional:
                    item.isAdditional === true,

                uploadStatus:
                    item.success === false
                        ? "FAILED"
                        : "UPLOADED"
            };
        });
    }


    /* =====================================================
       BUILD DOWNLOAD INFORMATION
    ===================================================== */

    function buildDownloads(uploadedDownloads) {

        return array(uploadedDownloads).map((download, index) => {

            const item = object(download);

            return {

                index: index + 1,

                name:
                    item.name ||
                    item.fileName ||
                    `Download ${index + 1}`,

                path:
                    item.path ||
                    item.githubPath ||
                    item.uploadPath ||
                    "",

                url:
                    item.url ||
                    item.downloadUrl ||
                    item.html_url ||
                    "",

                size:
                    item.size || 0,

                type:
                    item.mimeType ||
                    item.type ||
                    "",

                uploadStatus:
                    item.success === false
                        ? "FAILED"
                        : "UPLOADED"
            };
        });
    }


    /* =====================================================
       UPDATE VIDEO PATHS
    ===================================================== */

    function updateVideoPaths(project, videos) {

        if (
            S.videoSaver &&
            typeof S.videoSaver.updatePaths === "function"
        ) {

            S.videoSaver.updatePaths(
                project,
                videos
            );

            return;
        }

        console.warn(
            "[JSON BUILDER] Video path updater unavailable. " +
            "Preserving uploaded video information."
        );

        project.projectVideos = buildVideos(videos);
    }


    /* =====================================================
       BUILD PROJECT JSON
    ===================================================== */

    function build(collected, media) {

        console.log(
            "[JSON BUILDER] STARTING PROJECT JSON GENERATION"
        );

        collected = object(collected);

        media = object(media);

        const information = object(
            collected.projectInformation
        );

        const project = clean(information) || {};

        const existingProjectId =
            typeof project.projectId === "string"
                ? project.projectId.trim()
                : "";

        const stateProjectId =
            typeof S.state.projectId === "string"
                ? S.state.projectId.trim()
                : "";

        const importedProjectId =
            typeof window.ProjectState?.projectId === "string"
                ? window.ProjectState.projectId.trim()
                : "";

        project.projectId =
            existingProjectId ||
            importedProjectId ||
            stateProjectId ||
            "project_" +
                Date.now() +
                "_" +
                Math.random().toString(36).substring(2, 9);

        S.state.projectId = project.projectId;

        if (
            window.ProjectState &&
            !window.ProjectState.projectId
        ) {
            window.ProjectState.projectId =
                project.projectId;
        }

        /* FORM INFORMATION */

        project.formFields = clean(
            collected.formFields || {}
        ) || {};

        /* PRESERVE FORM INFORMATION */

        if (information.formInformation) {

            project.formInformation = clean(
                information.formInformation
            );
        }

        /* ALL UPLOADED IMAGES */

        const uploadedImages = array(
            media.uploadedImages
        );

        project.projectImages = buildImages(
            uploadedImages
        );

        /* ALL UPLOADED VIDEOS */

        const uploadedVideos = array(
            media.uploadedVideos
        );

        updateVideoPaths(
            project,
            uploadedVideos
        );

        /* ALL UPLOADED DOWNLOADS */

        const uploadedDownloads = array(
            media.uploadedDownloads
        );

        if (
            S.downloads &&
            typeof S.downloads.build === "function"
        ) {

            project.projectDownloads = S.downloads.build(
                uploadedDownloads
            );

        } else {

            project.projectDownloads = buildDownloads(
                uploadedDownloads
            );
        }

        /* DOWNLOAD LINKS */

        project.projectDownloadLinks = clean(
            collected.downloads?.links || []
        ) || [];

        /* ALL UPLOADED FILE INFORMATION */

        project.exportedFiles = {

            images: fileInformation(uploadedImages),

            videos: buildVideos(uploadedVideos),

            downloads: buildDownloads(uploadedDownloads)

        };

        /* FILE TOTALS */

        project.exportTotals = {

            images: uploadedImages.length,

            videos: uploadedVideos.length,

            downloads: uploadedDownloads.length,

            total:
                uploadedImages.length +
                uploadedVideos.length +
                uploadedDownloads.length
        };

        /* EXPORT INFORMATION */

        project.exportFormat = "GitHub Project Folder";

        project.exportedAt = new Date().toISOString();

        /* SAVE REPORT */

        project.saveReport = clean(
            S.state?.report || {}
        ) || {};

        /* JSON VALIDATION */

        let jsonText;

        try {

            jsonText = JSON.stringify(
                project,
                null,
                4
            );

        } catch (error) {

            throw new Error(
                "PROJECT JSON COULD NOT BE BUILT: " +
                error.message
            );
        }

        if (!jsonText) {

            throw new Error(
                "PROJECT JSON COULD NOT BE CONVERTED TO TEXT."
            );
        }

        /* VERIFY PARSING */

        try {

            JSON.parse(jsonText);

        } catch (error) {

            throw new Error(
                "GENERATED PROJECT JSON IS INVALID: " +
                error.message
            );
        }

        console.log(
            "[JSON BUILDER] PROJECT JSON SUCCESSFULLY GENERATED"
        );

        console.log(
            "[JSON BUILDER] FILE TOTALS",
            project.exportTotals
        );

        console.log(
            "[JSON BUILDER] GENERATED JSON",
            project
        );

        /* MAKE GENERATED JSON AVAILABLE */

        window.ProjectGeneratedJSON = project;

        window.ProjectGeneratedJSONString = jsonText;

        return project;
    }


    /* =====================================================
       PUBLIC JSON BUILDER
    ===================================================== */

    S.jsonBuilder = {

        clean,

        build,

        buildImages,

        buildVideos,

        buildDownloads

    };


    /* =====================================================
       READY
    ===================================================== */

    console.log(
        "[PROJECT JSON BUILDER] LOADED"
    );

    console.log(
        "[PROJECT JSON BUILDER] AUTOMATIC JSON GENERATION READY"
    );

})();
