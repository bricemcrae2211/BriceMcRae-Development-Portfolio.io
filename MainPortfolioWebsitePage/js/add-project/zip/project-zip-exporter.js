"use strict";

/* =====================================================
   PROJECT ZIP EXPORTER

   RESPONSIBILITY:
   01. Collect project information.
   02. Create ZIP folder structure.
   03. Export SECTION 03 images.
   04. Export videos and downloads.
   05. Serialize project JSON.
   06. Generate and download ZIP.

   IMAGE EXPORT:
   ProjectImageExporter.exportSectionImages()

   VIDEO / DOWNLOAD EXPORT:
   ProjectZipSerializer.convert()
===================================================== */

window.ProjectZipExporter = (() => {

    /* =====================================================
       01. JSZIP DETECTION
    ===================================================== */

    function getJSZip() {

        if (typeof window.JSZip === "undefined") {

            throw new Error(
                "JSZip is missing. Load JSZip before the project exporter scripts."
            );

        }

        return window.JSZip;

    }

    /* =====================================================
       02. DOWNLOAD ZIP
    ===================================================== */

    function download(blob, filename) {

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = url;

        link.download = filename;

        document.body.appendChild(link);

        link.click();

        link.remove();

        setTimeout(() => {

            URL.revokeObjectURL(url);

        }, 2000);

    }

    /* =====================================================
       03. EXPORT PROJECT
    ===================================================== */

    async function exportProject() {

        const U = window.ProjectExportUtils;

        try {

            U.reset();

            U.debug(
                "info",
                "PROJECT ZIP EXPORT STARTED."
            );

            /* =============================================
               STEP 01. VALIDATE REQUIRED MODULES
            ============================================= */

            if (!U) {

                throw new Error(
                    "ProjectExportUtils is missing."
                );

            }

            if (
                !window.ProjectExportStructure ||
                typeof window.ProjectExportStructure.createFolders !== "function"
            ) {

                throw new Error(
                    "ProjectExportStructure is missing or incomplete."
                );

            }

            if (
                !window.ProjectDataCollector ||
                typeof window.ProjectDataCollector.build !== "function"
            ) {

                throw new Error(
                    "ProjectDataCollector is missing or incomplete."
                );

            }

            if (
                !window.ProjectImageExporter ||
                typeof window.ProjectImageExporter.exportSectionImages !== "function"
            ) {

                throw new Error(
                    "ProjectImageExporter is missing or incomplete."
                );

            }

            if (
                !window.ProjectZipSerializer ||
                typeof window.ProjectZipSerializer.convert !== "function"
            ) {

                throw new Error(
                    "ProjectZipSerializer is missing or incomplete."
                );

            }

            /* =============================================
               STEP 02. CREATE ZIP
            ============================================= */

            if (!window.JSZip && window.ProjectJSZipReady) {
                await window.ProjectJSZipReady;
            }

            const JSZip = getJSZip();

            const zip = new JSZip();

            window.ProjectExportStructure.createFolders(zip);

            U.debug(
                "success",
                "ZIP FOLDER STRUCTURE CREATED."
            );

            /* =============================================
               STEP 03. COLLECT PROJECT INFORMATION
            ============================================= */

            const project = window.ProjectDataCollector.build();

            if (
                !project ||
                typeof project !== "object"
            ) {

                throw new Error(
                    "Project information could not be collected."
                );

            }

            const title =
                project.projectTitle ||
                project.title ||
                "Project";

            U.debug(
                "success",
                "PROJECT INFORMATION COLLECTED.",
                {
                    title: title
                }
            );

            /* =============================================
               STEP 04. EXPORT SECTION 03 IMAGES

               EXPORTS:
               - Cover image from #projectImage.
               - Every SECTION 03 screenshot.
               - Screenshot IDs.
               - Screenshot titles.
               - Screenshot tags.
               - Screenshot descriptions.
               - Tag-based folders.
               - Placeholder PNG files.

               ALSO UPDATES:
               project.projectImages

               IMPORTANT:
               This runs BEFORE ZIP SERIALIZATION.
            ============================================= */

            U.debug(
                "info",
                "STARTING SECTION 03 IMAGE EXPORT."
            );

            const imageResults =
                await window.ProjectImageExporter.exportSectionImages(
                    zip,
                    project
                );

            U.debug(
                "success",
                "SECTION 03 IMAGE EXPORT FINISHED.",
                {
                    cover: imageResults.cover,
                    screenshotCount: imageResults.screenshots.length,
                    screenshots: imageResults.screenshots
                }
            );

            /* =============================================
               STEP 05. EXPORT VIDEOS AND DOWNLOADS

               Existing serializer remains responsible
               for videos, downloads and other project data.

               No video or download module is changed.
            ============================================= */

            U.debug(
                "info",
                "STARTING VIDEO, DOWNLOAD AND PROJECT DATA EXPORT."
            );

            const exportData =
                await window.ProjectZipSerializer.convert(
                    zip,
                    project
                );

            if (
                !exportData ||
                typeof exportData !== "object"
            ) {

                throw new Error(
                    "Project ZIP serialization failed."
                );

            }

            U.debug(
                "success",
                "PROJECT DATA SERIALIZED."
            );

            /* =============================================
               STEP 06. SAVE PROJECT JSON

               Image paths have already been updated
               by ProjectImageExporter.
            ============================================= */

            zip.file(
                "project.json",
                JSON.stringify(exportData, null, 4)
            );

            U.debug(
                "success",
                "PROJECT JSON SAVED."
            );

            /* =============================================
               STEP 07. GENERATE ZIP
            ============================================= */

            U.debug(
                "info",
                "GENERATING PROJECT ZIP."
            );

            const blob = await zip.generateAsync(

                {
                    type: "blob",

                    compression: "DEFLATE",

                    compressionOptions: {
                        level: 5
                    }
                },

                metadata => {

                    U.debug(
                        "info",
                        "ZIP GENERATION PROGRESS: " +
                        Math.floor(metadata.percent) +
                        "%"
                    );

                }

            );

            /* =============================================
               STEP 08. DOWNLOAD ZIP
            ============================================= */

            const filename =
                U.safeName(title) + ".zip";

            download(
                blob,
                filename
            );

            /* =============================================
               STEP 09. EXPORT COMPLETE
            ============================================= */

            U.debug(
                "success",
                "PROJECT ZIP EXPORT FINISHED.",
                {
                    filename: filename,
                    size: blob.size,
                    projectData: exportData
                }
            );

            alert(
                "PROJECT ZIP EXPORT FINISHED\n\n" +

                "Project: " + title + "\n\n" +

                "File: " + filename + "\n\n" +

                "Size: " +
                (blob.size / 1024 / 1024).toFixed(2) +
                " MB"
            );

            return {

                success: true,

                filename: filename,

                size: blob.size,

                projectData: exportData

            };

        } catch (error) {

            U.debug(
                "error",
                "PROJECT ZIP EXPORT FAILED.",
                error
            );

            alert(
                "PROJECT ZIP EXPORT FAILED\n\n" +
                error.message
            );

            return {

                success: false,

                message: error.message,

                error: error

            };

        }

    }

    /* =====================================================
       10. PUBLIC API
    ===================================================== */

    return Object.freeze({

        exportProject

    });

})();