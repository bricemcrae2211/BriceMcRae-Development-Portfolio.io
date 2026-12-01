
"use strict";

/* =====================================================
   PROJECT IMPORT MANAGER

   RESPONSIBILITIES:

   01. Route JSON imports to project information only.
   02. Read project.json and media from app-exported ZIP files.
   03. Keep media and video import failures independent.
   04. Report missing importers and media entries.

   ZIP media paths are resolved only inside the selected archive.
===================================================== */

window.ProjectImport = (() => {

    let initialized = false;

    /* =====================================================
       01. DEBUG
    ===================================================== */

    function debug(type, message, details = null) {

        if (
            window.DebugController &&
            typeof window.DebugController[type] === "function"
        ) {

            window.DebugController[type](
                "PROJECT IMPORT MANAGER",
                message,
                details
            );

        } else {

            console.log(
                "[PROJECT IMPORT MANAGER]",
                message,
                details || ""
            );

        }

    }

    /* =====================================================
       02. CHECK INFORMATION IMPORTER
    ===================================================== */

    function checkInformationImporter() {

        const importer = window.ProjectInformationImporter;

        if (!importer) {

            return {
                exists: false,
                connected: false,
                message: "INFORMATION IMPORTER DOES NOT EXIST."
            };

        }

        if (
            typeof importer.importFile !== "function" ||
            typeof importer.validateJSON !== "function" ||
            typeof importer.importProjectData !== "function"
        ) {

            return {
                exists: true,
                connected: false,
                message: "INFORMATION IMPORTER FUNCTIONS ARE MISSING."
            };

        }

        return {
            exists: true,
            connected: true,
            message: "INFORMATION IMPORTER CONNECTED."
        };

    }

    /* =====================================================
       03. CHECK MEDIA IMPORTER
    ===================================================== */

    function checkMediaImporter() {

        const importer = window.ProjectMediaImporter;

        if (!importer) {

            return {
                exists: false,
                connected: false,
                message: "MEDIA IMPORTER DOES NOT EXIST."
            };

        }

        if (
            typeof importer.importFile !== "function" ||
            typeof importer.importZipData !== "function"
        ) {

            return {
                exists: true,
                connected: false,
                message: "MEDIA IMPORTER IMPORT FUNCTION IS MISSING."
            };

        }

        return {
            exists: true,
            connected: true,
            message: "MEDIA IMPORTER CONNECTED."
        };

    }

    /* =====================================================
       04. CHECK VIDEO IMPORTER
    ===================================================== */

    function checkVideoImporter() {

        const importer = window.ProjectVideoImporter;

        if (!importer) {

            return {
                exists: false,
                connected: false,
                message: "VIDEO IMPORTER DOES NOT EXIST."
            };

        }

        if (
            typeof importer.importFile !== "function" ||
            typeof importer.importZipData !== "function"
        ) {

            return {
                exists: true,
                connected: false,
                message: "VIDEO IMPORTER IMPORT FUNCTION IS MISSING."
            };

        }

        return {
            exists: true,
            connected: true,
            message: "VIDEO IMPORTER CONNECTED."
        };

    }

    function waitForProjectLayout() {
        const loader = window.AddProjectLayoutLoader;

        if (
            !loader ||
            typeof loader.waitUntilLoaded !== "function"
        ) {
            throw new Error(
                "The project section loader is unavailable."
            );
        }

        return loader.waitUntilLoaded();
    }

    /* =====================================================
       05. RUN INDIVIDUAL IMPORTER

       A failure here does not stop other importers.
    ===================================================== */

    async function runAction(name, action) {

        try {

            debug(
                "info",
                name + " IMPORT STARTED."
            );

            const result = await action();

            if (result && result.success === false) {

                debug(
                    "error",
                    name + " IMPORT FAILED.",
                    result
                );

                return {
                    success: false,
                    message: result.message || "Importer reported failure.",
                    result
                };

            }

            debug(
                "success",
                name + " IMPORT FINISHED.",
                result
            );

            return {
                success: true,
                result
            };

        } catch (error) {

            debug(
                "error",
                name + " IMPORT FAILED.",
                error
            );

            return {
                success: false,
                message: error.message,
                error
            };

        }

    }

    async function runImporter(name, importer, file) {
        return runAction(name, () => importer.importFile(file));
    }

    function normalizeZipPath(path) {
        if (typeof path !== "string") return "";

        return path
            .replace(/\\/g, "/")
            .trim()
            .replace(/^(\.\/)+/, "")
            .replace(/^\/+/, "");
    }

    function getMimeType(path) {
        const extension = (path.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase();
        const mimeTypes = {
            jpg: "image/jpeg",
            jpeg: "image/jpeg",
            png: "image/png",
            webp: "image/webp",
            gif: "image/gif",
            bmp: "image/bmp",
            avif: "image/avif",
            svg: "image/svg+xml",
            tif: "image/tiff",
            tiff: "image/tiff",
            mp4: "video/mp4",
            webm: "video/webm",
            mov: "video/quicktime",
            avi: "video/x-msvideo",
            mkv: "video/x-matroska",
            m4v: "video/x-m4v",
            wmv: "video/x-ms-wmv",
            zip: "application/zip",
            pdf: "application/pdf"
        };

        return mimeTypes[extension] || "application/octet-stream";
    }

    async function loadZipProject(file) {
        if (!window.JSZip && window.ProjectJSZipReady) {
            await window.ProjectJSZipReady;
        }

        if (!window.JSZip || typeof window.JSZip.loadAsync !== "function") {
            throw new Error("JSZip is unavailable; ZIP import cannot continue.");
        }

        const zip = await window.JSZip.loadAsync(file);
        const projectEntry = zip.file("project.json") ||
            Object.values(zip.files).find(entry =>
                !entry.dir && entry.name.toLowerCase() === "project.json"
            );

        if (!projectEntry) {
            throw new Error("The ZIP archive does not contain a root project.json file.");
        }

        let projectData;

        try {
            projectData = JSON.parse(await projectEntry.async("string"));
        } catch (error) {
            throw new Error("The ZIP project.json is invalid: " + error.message);
        }

        const resolvedFiles = new Map();
        const resolveFile = async path => {
            const zipPath = normalizeZipPath(path);

            if (!zipPath || !/^(images|videos|downloads)\//i.test(zipPath)) {
                return null;
            }

            if (!resolvedFiles.has(zipPath)) {
                resolvedFiles.set(zipPath, (async () => {
                    const entry = zip.file(zipPath);

                    if (!entry || entry.dir) return null;

                    const bytes = await entry.async("uint8array");
                    const name = zipPath.split("/").pop();

                    return new File([bytes], name, {
                        type: getMimeType(name),
                        lastModified: entry.date?.getTime() || Date.now()
                    });
                })());
            }

            return resolvedFiles.get(zipPath);
        };

        return { projectData, resolveFile };
    }

    /* =====================================================
       06. IMPORT PROJECT
    ===================================================== */

    async function importProject(file) {

        debug(
            "info",
            "IMPORT REQUEST RECEIVED."
        );

        /* CHECK FILE */

        if (!file) {
            alert("IMPORT MANAGER ERROR\n\nNo file was selected.");
            return false;
        }

        const fileName = String(file.name || "").toLowerCase();
        const importType = fileName.endsWith(".json")
            ? "json"
            : fileName.endsWith(".zip")
                ? "zip"
                : "";

        if (!importType) {
            alert("Please select a .json or .zip project file.");
            return false;
        }

        debug(
            "info",
            "Waiting for project sections to finish loading."
        );

        let layout;

        try {
            layout = await waitForProjectLayout();
        } catch (error) {
            alert("Project sections could not be loaded:\n\n" + error.message);
            return { success: false, message: error.message };
        }

        const informationStatus = checkInformationImporter();
        const statuses = { information: informationStatus };
        const results = {};
        let resolveFile = null;
        let projectData = null;

        if (importType === "zip") {
            statuses.media = checkMediaImporter();
            statuses.video = checkVideoImporter();

            try {
                const loaded = await loadZipProject(file);
                projectData = loaded.projectData;
                resolveFile = loaded.resolveFile;
                window.ProjectInformationImporter.validateJSON(projectData);
            } catch (error) {
                alert("ZIP IMPORT FAILED\n\n" + error.message);
                return { success: false, message: error.message, layout };
            }
        }

        Object.entries(statuses).forEach(([name, status]) => {
            debug(status.connected ? "success" : "error", status.message);
        });

        if (informationStatus.connected) {
            results.information = importType === "json"
                ? await runImporter(
                    "INFORMATION IMPORTER",
                    window.ProjectInformationImporter,
                    file
                )
                : await runAction(
                    "INFORMATION IMPORTER",
                    () => window.ProjectInformationImporter.importProjectData(projectData)
                );
        } else {
            results.information = {
                success: false,
                skipped: true,
                message: informationStatus.message
            };
        }

        if (importType === "zip") {
            results.media = statuses.media.connected
                ? await runAction(
                    "MEDIA IMPORTER",
                    () => window.ProjectMediaImporter.importZipData(projectData, resolveFile)
                )
                : {
                    success: false,
                    skipped: true,
                    message: statuses.media.message
                };

            results.video = statuses.video.connected
                ? await runAction(
                    "VIDEO IMPORTER",
                    () => window.ProjectVideoImporter.importZipData(projectData, resolveFile)
                )
                : {
                    success: false,
                    skipped: true,
                    message: statuses.video.message
                };
        } else {
            results.media = {
                success: true,
                skipped: true,
                message: "Skipped: JSON imports project information only."
            };
            results.video = {
                success: true,
                skipped: true,
                message: "Skipped: JSON imports project information only."
            };
        }

        const informationDetails = results.information.result?.result;
        const missingFields = informationDetails?.missing?.length || 0;
        const failedFields = informationDetails?.failed?.length || 0;
        const missingFiles = [
            ...(results.media.result?.missingFiles || []),
            ...(results.video.result?.missingFiles || [])
        ];
        const failed = Object.entries(results).filter(([name, result]) =>
            !result.success &&
            !(importType === "json" &&
                (name === "media" || name === "video") &&
                result.skipped)
        ).length;
        const successful = Object.values(results).filter(
            result => result.success && !result.skipped
        ).length;
        const report = {
            success:
                failed === 0 &&
                layout.failed === 0 &&
                missingFields === 0 &&
                failedFields === 0 &&
                missingFiles.length === 0,
            partial:
                failed > 0 ||
                layout.failed > 0 ||
                missingFields > 0 ||
                failedFields > 0 ||
                missingFiles.length > 0,
            type: importType,
            layout,
            informationFields: {
                imported: informationDetails?.imported || 0,
                missing: missingFields,
                failed: failedFields
            },
            missingFiles: Array.from(new Set(missingFiles)),
            information: results.information,
            media: results.media,
            video: results.video,
            importers: statuses
        };

        debug(
            report.success ? "success" : "info",
            "PROJECT IMPORT FINISHED.",
            report
        );

        const imageSummary = importType === "json"
            ? "Skipped (JSON information-only)"
            : `${results.media.result?.screenshotCount ?? 0} screenshots`;
        const downloadSummary = importType === "json"
            ? "Skipped (JSON information-only)"
            : String(results.media.result?.downloadCount ?? 0);
        const videoSummary = importType === "json"
            ? "Skipped (JSON information-only)"
            : results.video.result?.counts
                ? String(
                    results.video.result.counts.mainVideo +
                    results.video.result.counts.additionalVideos
                )
                : "0";
        const missingFileSummary = report.missingFiles.length
            ? [
                "",
                "Missing ZIP entries:",
                ...report.missingFiles.slice(0, 10),
                ...(report.missingFiles.length > 10
                    ? [`...and ${report.missingFiles.length - 10} more`]
                    : [])
            ].join("\n")
            : "";

        const message = [
            `PROJECT ${importType.toUpperCase()} IMPORT ${
                report.success ? "COMPLETE" : successful ? "PARTIAL" : "FAILED"
            }`,
            "",
            `Sections loaded: ${layout.successful}/${layout.total}`,
            `Information fields imported: ${report.informationFields.imported}`,
            `Fields not found: ${missingFields}`,
            `Fields not imported: ${failedFields}`,
            `Images imported: ${imageSummary}`,
            `Downloads imported: ${downloadSummary}`,
            `Videos imported: ${videoSummary}`,
            `ZIP files missing: ${report.missingFiles.length}`,
            "",
            `Information importer: ${results.information.success ? "SUCCESS" : results.information.message}`,
            `Media importer: ${results.media.skipped ? results.media.message : results.media.success ? "SUCCESS" : results.media.message}`,
            `Video importer: ${results.video.skipped ? results.video.message : results.video.success ? "SUCCESS" : results.video.message}`,
            missingFileSummary
        ].join("\n");

        alert(message);
        return report;

    }

    /* =====================================================
       11. INITIALIZE
    ===================================================== */

    function initialize() {

        if (initialized) {
            return;
        }

        initialized = true;

        debug(
            "info",
            "PROJECT IMPORT MANAGER INITIALIZED."
        );

        const statuses = {

            information: checkInformationImporter(),

            media: checkMediaImporter(),

            video: checkVideoImporter()

        };

        Object.entries(statuses).forEach(([name, status]) => {

            debug(
                status.connected ? "success" : "error",
                status.message
            );

        });

    }

    /* =====================================================
       12. PUBLIC API
    ===================================================== */

    return Object.freeze({

        initialize,

        importProject,

        checkInformationImporter,

        checkMediaImporter,

        checkVideoImporter

    });

})();

window.ProjectImport.initialize();
