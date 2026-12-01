
"use strict";

/* =========================================================
   PROJECT GITHUB UPLOADER

   AUTOMATICALLY:
   01. Gets GitHub token.
   02. Creates project folders through file uploads.
   03. Uploads ALL collected images.
   04. Uploads ALL collected videos.
   05. Uploads ALL downloads and archives.
   06. Uploads automatically generated project.json.
   07. Updates existing GitHub files.
   08. Preserves video metadata.
   09. Records successful and failed uploads.

   CONNECTS TO:
   window.ProjectSystem
========================================================= */

(() => {

    /* =====================================================
       SYSTEM CHECK
    ===================================================== */

    const S = window.ProjectSystem;

    if (!S) {
        throw new Error("PROJECT CONFIG NOT LOADED.");
    }

    if (!S.state) {
        throw new Error("PROJECT STATE NOT FOUND.");
    }

    const state = S.state;


    /* =====================================================
       GITHUB TOKEN
    ===================================================== */

    function getToken() {

        const token = window.prompt(
            "Enter your GitHub Personal Access Token:"
        );

        return token && token.trim()
            ? token.trim()
            : null;
    }


    /* =====================================================
       PATH HANDLING
    ===================================================== */

    function encodePath(path) {

        return String(path)
            .split("/")
            .filter(Boolean)
            .map(encodeURIComponent)
            .join("/");
    }


    function getFullPath(destination) {

        return [
            S.config.ROOT_FOLDER,
            state.projectTitle,
            destination
        ]
            .filter(Boolean)
            .join("/");
    }


    function getURL(path) {

        return (
            `${S.config.API}/repos/` +
            `${S.config.OWNER}/` +
            `${S.config.REPOSITORY}/contents/` +
            encodePath(path)
        );
    }


    /* =====================================================
       GITHUB REQUEST
    ===================================================== */

    async function request(endpoint, token, options = {}) {

        const response = await fetch(endpoint, {

            ...options,

            headers: {

                "Accept": "application/vnd.github+json",

                "Authorization": `Bearer ${token}`,

                "X-GitHub-Api-Version": "2022-11-28",

                ...(options.headers || {})

            }

        });

        let result = {};

        try {
            result = await response.json();
        } catch {
            result = {};
        }

        if (!response.ok) {

            throw new Error(
                result.message ||
                `GitHub request failed: HTTP ${response.status}`
            );
        }

        return result;
    }


    /* =====================================================
       CHECK EXISTING FILE
    ===================================================== */

    async function existing(endpoint, token) {

        const response = await fetch(
            `${endpoint}?ref=${encodeURIComponent(S.config.BRANCH)}`,
            {
                headers: {

                    "Accept": "application/vnd.github+json",

                    "Authorization": `Bearer ${token}`,

                    "X-GitHub-Api-Version": "2022-11-28"

                }
            }
        );

        if (response.status === 404) {
            return null;
        }

        let result = {};

        try {
            result = await response.json();
        } catch {
            result = {};
        }

        if (!response.ok) {

            throw new Error(
                result.message ||
                `Could not check existing GitHub file: HTTP ${response.status}`
            );
        }

        return result;
    }


    /* =====================================================
       FILE TO BASE64
    ===================================================== */

    function base64(file) {

        return new Promise((resolve, reject) => {

            const reader = new FileReader();

            reader.onload = () => {

                const value = String(reader.result || "");

                const comma = value.indexOf(",");

                if (comma < 0) {

                    reject(
                        new Error("Could not convert file to Base64.")
                    );

                    return;
                }

                resolve(value.slice(comma + 1));
            };

            reader.onerror = () => {

                reject(
                    new Error(
                        `Could not read file: ${file.name}`
                    )
                );
            };

            reader.readAsDataURL(file);

        });
    }


    /* =====================================================
       UPLOAD ONE FILE
    ===================================================== */

    async function upload(file, destination, token, type) {

        if (!S.isFile(file)) {

            throw new Error(
                "The original selected file is unavailable."
            );
        }

        if (file.size > S.config.MAX_FILE_SIZE) {

            throw new Error(
                `File exceeds GitHub Contents API limit. ` +
                `Size: ${(file.size / 1048576).toFixed(2)} MB.`
            );
        }

        const fullPath = getFullPath(destination);

        const endpoint = getURL(fullPath);

        S.debug("UPLOADING FILE", {

            type,

            originalName: file.name,

            destination: fullPath,

            size: file.size

        });

        const content = await base64(file);

        const old = await existing(endpoint, token);

        const body = {

            message: `Upload ${destination}`,

            content,

            branch: S.config.BRANCH

        };

        if (old?.sha) {
            body.sha = old.sha;
        }

        const result = await request(
            endpoint,
            token,
            {
                method: "PUT",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(body)
            }
        );

        const item = {

            type,

            name: file.name,

            path: destination,

            fullPath,

            size: file.size,

            sizeMB: +(
                file.size / 1048576
            ).toFixed(2),

            mimeType: file.type,

            html_url: result.content?.html_url || ""

        };

        state.uploadedFiles.push(item);

        state.report.uploaded.push(item);

        S.debug("UPLOAD COMPLETE", item);

        return item;
    }


    /* =====================================================
       UPLOAD FILE LIST

       Supports:
       - Images
       - Videos
       - Downloads
       - Archives
       - Placeholder image Files
    ===================================================== */

    async function uploadList(items, type, token) {

        if (!Array.isArray(items)) {

            throw new Error(
                `${type} upload received an invalid file list.`
            );
        }

        const successful = [];

        for (let i = 0; i < items.length; i++) {

            const item = items[i];

            const file = item.file;

            const path = item.path;

            const filename =
                file?.name ||
                item.filename ||
                item.record?.name ||
                "Unknown file";

            S.log(
                `${type} ${i + 1}/${items.length}`,
                filename,
                path
            );

            try {

                if (!path) {

                    throw new Error(
                        "Upload destination path is missing."
                    );
                }

                if (!S.isFile(file)) {

                    throw new Error(
                        "Original file or placeholder file is unavailable."
                    );
                }

                const result = await upload(
                    file,
                    path,
                    token,
                    type
                );

                const saved = {

                    ...result,

                    record: item.record || null,

                    videoRecord: item.videoRecord || null,

                    videoTag: item.videoTag || "",

                    videoCategory: item.videoCategory || "",

                    sourceKey: item.sourceKey || "",

                    isMainVideo: Boolean(item.isMainVideo),

                    isAdditional: Boolean(item.isAdditional),

                    isPlaceholder: Boolean(item.placeholder),

                    missingOriginal: Boolean(item.missing)

                };

                successful.push(saved);

                if (type === "IMAGE") {

                    state.report.totals.imagesUploaded++;

                } else if (type === "VIDEO") {

                    state.report.totals.videosUploaded++;

                } else if (type === "DOWNLOAD / ARCHIVE") {

                    state.report.totals.downloadsUploaded++;

                }

            } catch (error) {

                S.report.fail(
                    state.report,
                    type,
                    filename,
                    error,
                    path
                );

                console.error(
                    "[GITHUB UPLOAD ERROR]",
                    type,
                    filename,
                    path,
                    error
                );
            }
        }

        console.log(
            `[GITHUB] ${type} UPLOAD FINISHED`,
            {
                attempted: items.length,
                uploaded: successful.length,
                failed: items.length - successful.length
            }
        );

        return successful;
    }


    /* =====================================================
       GENERATE PROJECT JSON

       ProjectSave supplies the collected information
       and uploaded media to the JSON builder.

       This function uploads the finished JSON automatically.
    ===================================================== */

    async function uploadJSON(project, token) {

        if (!project || typeof project !== "object") {

            throw new Error(
                "PROJECT JSON COULD NOT BE GENERATED."
            );
        }

        if (!state.projectTitle) {

            throw new Error(
                "PROJECT TITLE IS MISSING."
            );
        }

        const path = getFullPath(
            S.config.FILE_NAME || "project.json"
        );

        const endpoint = getURL(path);

        const old = await existing(endpoint, token);

        const json = JSON.stringify(project, null, 4);

        if (!json) {

            throw new Error(
                "PROJECT JSON COULD NOT BE CONVERTED."
            );
        }

        const content = btoa(
            unescape(
                encodeURIComponent(json)
            )
        );

        const body = {

            message: `Save project ${state.projectTitle}`,

            content,

            branch: S.config.BRANCH

        };

        if (old?.sha) {
            body.sha = old.sha;
        }

        const result = await request(
            endpoint,
            token,
            {

                method: "PUT",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(body)

            }
        );

        state.report.projectJSON = {

            attempted: true,

            saved: true,

            path,

            error: "",

            url: result.content?.html_url || ""

        };

        console.log(
            "[GITHUB] PROJECT JSON SAVED",
            state.report.projectJSON
        );

        return result;
    }


    /* =====================================================
       AUTOMATIC COMPLETE PROJECT UPLOAD

       Can be called by ProjectSave after it has:
       01. Collected information.
       02. Collected images.
       03. Collected videos.
       04. Collected downloads.
       05. Built the project JSON.
    ===================================================== */

    async function uploadCompleteProject(data, token) {

        if (!data || typeof data !== "object") {

            throw new Error(
                "PROJECT DATA WAS NOT PROVIDED."
            );
        }

        const uploadedImages = await uploadList(
            data.imageFiles || [],
            "IMAGE",
            token
        );

        const uploadedVideos = await uploadList(
            data.videoFiles || [],
            "VIDEO",
            token
        );

        const uploadedDownloads = await uploadList(
            data.downloadFiles || [],
            "DOWNLOAD / ARCHIVE",
            token
        );

        const media = {

            imageFiles: data.imageFiles || [],

            videoFiles: data.videoFiles || [],

            downloadFiles: data.downloadFiles || [],

            uploadedImages,

            uploadedVideos,

            uploadedDownloads

        };

        const projectJSON = S.jsonBuilder.build(
            data.collected,
            media
        );

        if (!projectJSON || typeof projectJSON !== "object") {

            throw new Error(
                "PROJECT JSON BUILDER RETURNED NO DATA."
            );
        }

        projectJSON.saveReport = S.jsonBuilder.clean(
            state.report
        );

        await uploadJSON(projectJSON, token);

        return {

            projectJSON,

            media,

            uploadedImages,

            uploadedVideos,

            uploadedDownloads

        };
    }


    /* =====================================================
       PUBLIC GITHUB API
    ===================================================== */

    S.github = {

        getToken,

        upload,

        uploadList,

        uploadJSON,

        uploadCompleteProject

    };


    console.log(
        "[PROJECT GITHUB UPLOADER] LOADED"
    );

    console.log(
        "[PROJECT GITHUB UPLOADER] AUTOMATIC JSON UPLOAD READY"
    );

})();
