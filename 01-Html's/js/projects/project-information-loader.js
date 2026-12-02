
    "use strict";

    /* =====================================================
    INFORMATION IMPORTER

    CONTROLS:
    01. JSON parsing
    02. JSON validation
    03. Required information validation
    04. Image information validation
    05. Project state import
    06. Form information import
    07. Image preview updates
    08. Textarea resizing
    09. Project Loader connection
    10. Import status alerts

    DEBUG MESSAGES USE DEBUG CONTROLLER.
    ===================================================== */

    window.ProjectImport = (() => {


        /* =====================================================
        SETTINGS
        ===================================================== */

        const IMPORTER_NAME = "ProjectImport";

        let initialized = false;


        /* =====================================================
        DEBUG
        ===================================================== */

        function debug(type, message, details = null) {

            if (
                window.DebugController &&
                typeof window.DebugController[type] === "function"
            ) {

                window.DebugController[type](
                    "PROJECT IMPORT",
                    message,
                    details
                );

            } else {

                console.warn(
                    "[PROJECT IMPORT]",
                    message,
                    details
                );

            }

        }


        /* =====================================================
        ALERT
        ===================================================== */

        function showStatus(title, message) {

            alert(
                title + "\n\n" + message
            );

        }


        /* =====================================================
        CHECK PROJECT LOADER
        ===================================================== */

        function checkProjectLoader() {

            if (!window.ProjectLoader) {

                showStatus(
                    "PROJECT LOADER NOT FOUND",
                    "ProjectLoader does not exist.\n\n" +
                    "Required file: project-loader.js"
                );

                debug("error", "ProjectLoader is missing.");

                return false;

            }

            if (
                typeof window.ProjectLoader.discoverProjectFiles !== "function" ||
                typeof window.ProjectLoader.loadFilesWithConcurrency !== "function"
            ) {

                showStatus(
                    "PROJECT LOADER INVALID",
                    "ProjectLoader exists but required functions are missing.\n\n" +
                    "Required functions:\n" +
                    "- discoverProjectFiles()\n" +
                    "- loadFilesWithConcurrency()"
                );

                debug("error", "ProjectLoader functions are missing.");

                return false;

            }

            debug(
                "success",
                "Project Loader connection verified."
            );

            return true;

        }


        /* =====================================================
        VALIDATE JSON
        ===================================================== */

        function validateProjectJSON(data) {

            /* ROOT OBJECT */

            if (
                !data ||
                typeof data !== "object" ||
                Array.isArray(data)
            ) {

                throw new Error(
                    "INVALID JSON STRUCTURE.\n\n" +
                    "The JSON root must be a project information object."
                );

            }


            /* PROJECT ID */

            if (
                typeof data.projectId !== "string" ||
                !data.projectId.trim()
            ) {

                throw new Error(
                    "MISSING PROJECT ID.\n\n" +
                    "Required property: projectId"
                );

            }


            /* PROJECT TITLE */

            const title = data.title || data.projectTitle;

            if (
                typeof title !== "string" ||
                !title.trim()
            ) {

                throw new Error(
                    "MISSING PROJECT TITLE.\n\n" +
                    "Required property: title or projectTitle"
                );

            }


            /* PROJECT IMAGES */

            if (data.projectImages !== undefined) {

                if (
                    !data.projectImages ||
                    typeof data.projectImages !== "object" ||
                    Array.isArray(data.projectImages)
                ) {

                    throw new Error(
                        "INVALID PROJECT IMAGES.\n\n" +
                        "projectImages must be an object."
                    );

                }

            }


            /* COVER IMAGE */

            if (
                data.projectImages &&
                data.projectImages.cover !== undefined &&
                typeof data.projectImages.cover !== "string"
            ) {

                throw new Error(
                    "INVALID COVER IMAGE.\n\n" +
                    "projectImages.cover must be a string."
                );

            }


            /* SCREENSHOTS */

            const screenshots =
                data.projectImages?.screenshots ??
                data.screenshots;

            if (
                screenshots !== undefined &&
                (
                    !Array.isArray(screenshots) ||
                    !screenshots.every(image =>
                        typeof image === "string" ||
                        (
                            image !== null &&
                            typeof image === "object" &&
                            !Array.isArray(image) &&
                            (
                                typeof image.path === "string" ||
                                typeof image.url === "string"
                            )
                        )
                    )
                )
            ) {

                throw new Error(
                    "INVALID SCREENSHOTS.\n\n" +
                    "Screenshots must be strings or objects with a path or URL."
                );

            }


            /* CREATED DATE */

            if (
                data.createdAt !== undefined &&
                typeof data.createdAt !== "string"
            ) {

                throw new Error(
                    "INVALID CREATED DATE.\n\n" +
                    "createdAt must be a string."
                );

            }


            debug(
                "success",
                "PROJECT JSON IS VALID.",
                {
                    projectId: data.projectId,
                    title: title
                }
            );

            return true;

        }


        /* =====================================================
        CHECK IMPORT REQUIREMENTS
        ===================================================== */

        function checkImportRequirements() {

            if (
                !window.ProjectState ||
                typeof window.ProjectState !== "object"
            ) {

                throw new Error(
                    "PROJECT STATE NOT FOUND.\n\n" +
                    "Required script: project-state.js"
                );

            }


            if (
                !window.ProjectImagePreview ||
                typeof window.ProjectImagePreview.updateCoverPreview !== "function" ||
                typeof window.ProjectImagePreview.updateScreenshotPreviews !== "function"
            ) {

                throw new Error(
                    "IMAGE PREVIEW HANDLER NOT FOUND.\n\n" +
                    "Required functions:\n" +
                    "- ProjectImagePreview.updateCoverPreview()\n" +
                    "- ProjectImagePreview.updateScreenshotPreviews()"
                );

            }


            if (
                !window.ProjectTextareaHandler ||
                typeof window.ProjectTextareaHandler.resizeAllTextareas !== "function"
            ) {

                throw new Error(
                    "TEXTAREA HANDLER NOT FOUND.\n\n" +
                    "Required function:\n" +
                    "ProjectTextareaHandler.resizeAllTextareas()"
                );

            }

            return true;

        }


        /* =====================================================
        IMPORT FORM INFORMATION
        ===================================================== */

        function importFormInformation(data) {

            let importedFields = 0;

            Object.keys(data).forEach(key => {

                const field = document.getElementById(key);

                if (!field || field.type === "file") return;

                const value = data[key];

                if (value === null || value === undefined) return;


                if (field.type === "checkbox") {

                    field.checked = Boolean(value);

                } else if (field.type === "radio") {

                    if (field.value === String(value)) {

                        field.checked = true;

                    }

                } else if (
                    field.tagName === "SELECT" &&
                    field.multiple
                ) {

                    const selectedValues = Array.isArray(value)
                        ? value.map(String)
                        : [String(value)];

                    Array.from(field.options).forEach(option => {

                        option.selected =
                            selectedValues.includes(option.value);

                    });

                } else if (
                    typeof value !== "object" &&
                    typeof value !== "function"
                ) {

                    field.value = value;

                } else {

                    return;

                }

                importedFields++;

            });

            return importedFields;

        }


        /* =====================================================
        IMPORT PROJECT INFORMATION
        ===================================================== */

        function applyProjectInformation(data) {

            checkImportRequirements();


            /* PROJECT STATE */

            ProjectState.projectId = data.projectId;

            ProjectState.createdAt =
                data.createdAt || new Date().toISOString();


            /* FORM */

            const importedFields =
                importFormInformation(data);


            /* IMAGES */

            const images = data.projectImages || {};

            ProjectState.coverData =
                images.cover || data.coverImage || "";

            ProjectState.screenshotData =
                Array.isArray(images.screenshots)
                    ? [...images.screenshots]
                    : Array.isArray(data.screenshots)
                        ? [...data.screenshots]
                        : [];


            /* PREVIEWS */

            ProjectImagePreview.updateCoverPreview();

            ProjectImagePreview.updateScreenshotPreviews();


            /* TEXTAREAS */

            ProjectTextareaHandler.resizeAllTextareas();


            return {

                projectId: data.projectId,

                title: data.title || data.projectTitle,

                importedFields,

                coverImported: Boolean(ProjectState.coverData),

                screenshotCount: ProjectState.screenshotData.length

            };

        }


        /* =====================================================
        IMPORT JSON FILE
        ===================================================== */

        function importProjectFile(file) {

            return new Promise((resolve, reject) => {

                if (!file) {

                    reject(new Error("NO FILE SELECTED."));

                    return;

                }


                if (!file.name.toLowerCase().endsWith(".json")) {

                    reject(new Error(
                        "INVALID FILE TYPE.\n\nSelect a .json file."
                    ));

                    return;

                }


                const reader = new FileReader();


                reader.onload = () => {

                    try {

                        const data = JSON.parse(reader.result);


                        /* VALIDATE JSON */

                        validateProjectJSON(data);


                        /* IMPORT */

                        const result =
                            applyProjectInformation(data);


                        showStatus(
                            "PROJECT IMPORT SUCCESSFUL",
                            "JSON: VALID\n\n" +
                            "Project: " + result.title + "\n" +
                            "Project ID: " + result.projectId + "\n" +
                            "Form fields: " + result.importedFields + "\n" +
                            "Cover: " +
                            (result.coverImported ? "Imported" : "Not included") + "\n" +
                            "Screenshots: " + result.screenshotCount
                        );


                        debug(
                            "success",
                            "PROJECT IMPORT COMPLETED.",
                            result
                        );

                        resolve(result);

                    } catch (error) {

                        debug(
                            "error",
                            "PROJECT IMPORT FAILED: " + error.message,
                            error
                        );

                        showStatus(
                            "PROJECT IMPORT FAILED",
                            error.message
                        );

                        reject(error);

                    }

                };


                reader.onerror = () => {

                    const error = new Error(
                        "COULD NOT READ THE SELECTED JSON FILE."
                    );

                    showStatus(
                        "FILE READING FAILED",
                        error.message
                    );

                    reject(error);

                };


                reader.readAsText(file);

            });

        }


        /* =====================================================
        VALIDATE DOWNLOADED PROJECTS
        ===================================================== */

        async function validateLoadedProjects(projects) {

            if (!Array.isArray(projects)) {

                throw new Error(
                    "PROJECT LOADER DID NOT RETURN AN ARRAY."
                );

            }

            let valid = 0;
            let invalid = 0;

            const results = [];

            for (const project of projects) {

                try {

                    if (!project || !project.data) {

                        throw new Error(
                            "Project data is missing."
                        );

                    }

                    validateProjectJSON(project.data);

                    valid++;

                    results.push({
                        name: project.name,
                        path: project.path,
                        status: "VALID",
                        data: project.data
                    });

                    debug(
                        "success",
                        "JSON VALID: " + project.name
                    );

                } catch (error) {

                    invalid++;

                    results.push({
                        name: project?.name || "UNKNOWN FILE",
                        path: project?.path || "",
                        status: "INVALID",
                        error: error.message
                    });

                    debug(
                        "error",
                        "JSON INVALID: " + error.message,
                        project?.name
                    );

                }

            }


            showStatus(
                "PROJECT JSON VALIDATION COMPLETE",
                "Total files: " + projects.length + "\n\n" +
                "Valid JSON files: " + valid + "\n" +
                "Invalid JSON files: " + invalid
            );


            return {

                total: projects.length,

                valid,

                invalid,

                results

            };

        }


        /* =====================================================
        CONNECT TO PROJECT LOADER
        ===================================================== */

        async function connectProjectLoader() {

            debug(
                "info",
                "Checking Project Loader connection."
            );


            if (!checkProjectLoader()) {

                return false;

            }


            try {

                /* DISCOVER JSON FILES */

                const files =
                    await ProjectLoader.discoverProjectFiles();


                if (!Array.isArray(files)) {

                    throw new Error(
                        "Project Loader did not return a file list."
                    );

                }


                showStatus(
                    "PROJECT LOADER FOUND",
                    "Project Loader: CONNECTED\n" +
                    "Information Importer: CONNECTED\n\n" +
                    "Discovered JSON files: " + files.length
                );


                /* DOWNLOAD FILES */

                const loaded =
                    await ProjectLoader.loadFilesWithConcurrency(files);


                const successful = [];

                let downloadErrors = 0;

                loaded.forEach((result, index) => {

                    if (result.status === "fulfilled") {

                        successful.push(result.value);

                    } else {

                        downloadErrors++;

                        debug(
                            "error",
                            "JSON DOWNLOAD FAILED: " +
                            files[index].name,
                            result.reason
                        );

                    }

                });


                /* VALIDATE ALL DOWNLOADED JSON */

                const validation =
                    await validateLoadedProjects(successful);


                showStatus(
                    "PROJECT LOADING COMPLETE",
                    "Project Loader: CONNECTED\n" +
                    "Information Importer: CONNECTED\n\n" +
                    "Discovered files: " + files.length + "\n" +
                    "Downloaded files: " + successful.length + "\n" +
                    "Valid JSON: " + validation.valid + "\n" +
                    "Invalid JSON: " + validation.invalid + "\n" +
                    "Download errors: " + downloadErrors
                );


                return {

                    files,

                    loaded: successful,

                    validation,

                    downloadErrors

                };

            } catch (error) {

                debug(
                    "error",
                    "PROJECT LOADER CONNECTION FAILED: " + error.message
                );

                showStatus(
                    "PROJECT LOADER FAILED",
                    error.message
                );

                return false;

            }

        }


        /* =====================================================
        INITIALIZE
        ===================================================== */

        function initialize() {

            if (initialized) return;

            initialized = true;

            debug(
                "success",
                "Information Importer initialized."
            );

        }


        /* =====================================================
        PUBLIC FUNCTIONS
        ===================================================== */

        return {

            importProject: importProjectFile,

            importProjectFile,

            validateProjectJSON,

            validateLoadedProjects,

            connectProjectLoader,

            checkProjectLoader,

            initialize

        };

    })();
