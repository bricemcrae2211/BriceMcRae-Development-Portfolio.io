"use strict";

import {
    requestGitHubToken,
    clearGitHubToken
} from "../../../js/account/SIgn-Up/signup-token-retriever.js";

import {
    OWNER,
    REPOSITORY,
    BRANCH,
    GITHUB_API_BASE,
    GITHUB_API_VERSION,
    GITHUB_ACCEPT_HEADER
} from "../../../js/account/SIgn-Up/signup-config.js";

(() => {

    const VIDEO_DIRECTORY = "videos";
    const METADATA_PATH = `${VIDEO_DIRECTORY}/demo-reel.json`;
    const MAX_FILE_SIZE = 70 * 1024 * 1024;
    const API_BASE = GITHUB_API_BASE.replace(/\/+$/, "");

    const videoFile = document.getElementById("videoFile");
    const chooseButton = document.getElementById("chooseButton");
    const fileInfo = document.getElementById("fileInfo");
    const fileName = document.getElementById("fileName");
    const fileDetails = document.getElementById("fileDetails");
    const titleInput = document.getElementById("videoTitle");
    const categoryInput = document.getElementById("videoCategory");
    const descriptionInput =
        document.getElementById("videoDescription");
    const locationOutput = document.getElementById("videoLocation");
    const mainVideoInput = document.getElementById("isMainVideo");
    const uploadButton = document.getElementById("uploadButton");
    const uploadStatus = document.getElementById("uploadStatus");

    let selectedVideo = null;
    let uploading = false;

    function encodePath(path) {

        return path
            .split("/")
            .map(encodeURIComponent)
            .join("/");

    }

    function getFileURL(path) {

        return `${API_BASE}/${encodePath(path)}?ref=${encodeURIComponent(BRANCH)}`;

    }

    function getHeaders(token) {

        return {
            Accept: GITHUB_ACCEPT_HEADER,
            Authorization: `Bearer ${token}`,
            "X-GitHub-Api-Version": GITHUB_API_VERSION,
            "Content-Type": "application/json"
        };

    }

    async function readResponse(response) {

        const responseText = await response.text();

        let result;

        try {
            result = responseText ? JSON.parse(responseText) : {};
        } catch {
            throw new Error(
                `GitHub returned an unreadable response (HTTP ${response.status}).`
            );
        }

        if (!response.ok) {
            throw new Error(
                result.message ||
                `GitHub request failed (HTTP ${response.status}).`
            );
        }

        return result;

    }

    async function getRepositoryFile(path, token) {

        const response = await fetch(getFileURL(path), {
            method: "GET",
            headers: getHeaders(token),
            cache: "no-store"
        });

        if (response.status === 404) {
            return {
                exists: false,
                sha: null,
                data: null
            };
        }

        const file = await readResponse(response);

        if (!file.sha || file.type !== "file") {
            throw new Error(
                `GitHub returned invalid file information for ${path}.`
            );
        }

        return {
            exists: true,
            sha: file.sha,
            data: file.content
        };

    }

    async function getRootVideoFiles(token) {

        const response = await fetch(
            getFileURL(VIDEO_DIRECTORY),
            {
                method: "GET",
                headers: getHeaders(token),
                cache: "no-store"
            }
        );

        if (response.status === 404) {
            return [];
        }

        const files = await readResponse(response);

        if (!Array.isArray(files)) {
            throw new Error(
                `GitHub returned an invalid listing for ${VIDEO_DIRECTORY}.`
            );
        }

        return files.filter(file =>
            file.type === "file" &&
            typeof file.name === "string" &&
            /\.mp4$/i.test(file.name) &&
            typeof file.sha === "string"
        );

    }

    async function deleteRootVideo(file, token) {

        const path = `${VIDEO_DIRECTORY}/${file.name}`;
        const response = await fetch(
            `${API_BASE}/${encodePath(path)}`,
            {
                method: "DELETE",
                headers: getHeaders(token),
                body: JSON.stringify({
                    message: `Move root-level video into a title folder: ${file.name}`,
                    sha: file.sha,
                    branch: BRANCH
                })
            }
        );

        await readResponse(response);

    }

    function decodeBase64JSON(content) {

        const binary = atob(content.replace(/\s/g, ""));
        const bytes = Uint8Array.from(
            binary,
            character => character.charCodeAt(0)
        );

        return JSON.parse(
            new TextDecoder("utf-8", { fatal: true }).decode(bytes)
        );

    }

    function encodeBytesBase64(bytes) {

        let binary = "";
        const chunkSize = 0x8000;

        for (let index = 0; index < bytes.length; index += chunkSize) {
            const chunk = bytes.subarray(
                index,
                Math.min(index + chunkSize, bytes.length)
            );
            binary += String.fromCharCode(...chunk);
        }

        return btoa(binary);

    }

    function encodeTextBase64(value) {

        return encodeBytesBase64(
            new TextEncoder().encode(value)
        );

    }

    async function saveRepositoryFile(
        path,
        content,
        sha,
        message,
        token
    ) {

        const body = {
            message,
            branch: BRANCH,
            content
        };

        if (sha) {
            body.sha = sha;
        }

        const response = await fetch(
            `${API_BASE}/${encodePath(path)}`,
            {
                method: "PUT",
                headers: getHeaders(token),
                body: JSON.stringify(body)
            }
        );

        const result = await readResponse(response);

        if (
            !result.content ||
            result.content.path !== path ||
            !result.commit?.sha
        ) {
            throw new Error(
                `GitHub did not confirm the save of ${path}.`
            );
        }

        return result;

    }

    function loadMetadata(file) {

        if (!file.exists) {
            return {
                title: "Demo Reel",
                category: "",
                description: "",
                videos: []
            };
        }

        if (typeof file.data !== "string") {
            throw new Error(
                `The existing ${METADATA_PATH} file has no readable content.`
            );
        }

        let metadata;

        try {
            metadata = decodeBase64JSON(file.data);
        } catch {
            throw new Error(
                `The existing ${METADATA_PATH} file is not valid JSON.`
            );
        }

        if (
            !metadata ||
            typeof metadata !== "object" ||
            Array.isArray(metadata) ||
            !Array.isArray(metadata.videos)
        ) {
            throw new Error(
                `The existing ${METADATA_PATH} file has an invalid format.`
            );
        }

        return metadata;

    }

    function updateMetadata(metadata, entry, isMainVideo) {

        if (isMainVideo) {
            metadata.title = entry.title;
            metadata.category = entry.category;
            metadata.description = entry.description;

            metadata.videos = metadata.videos.map(video => ({
                ...video,
                isMainVideo: false
            }));
        }

        metadata.videos.push(entry);

        return metadata;

    }

    function removeRootVideoEntries(metadata) {

        let removedMainVideo = false;

        metadata.videos = metadata.videos.filter(video => {

            if (!video || typeof video !== "object") {
                throw new Error(
                    `The existing ${METADATA_PATH} file contains an invalid video entry.`
                );
            }

            const path = video.path ||
                `${VIDEO_DIRECTORY}/${video.filename || ""}`;

            if (!/^videos\/[^/]+\.mp4$/i.test(path)) {
                return true;
            }

            if (video.isMainVideo === true) {
                removedMainVideo = true;
            }

            return false;

        });

        return removedMainVideo;

    }

    function formatFileSize(bytes) {

        if (bytes >= 1024 * 1024) {
            return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
        }

        return `${(bytes / 1024).toFixed(2)} KB`;

    }

    function setStatus(message, kind = "") {

        uploadStatus.textContent = message;
        uploadStatus.className = kind
            ? `upload-${kind}`
            : "";

    }

    function ensureLocalUpload() {

        const allowedHosts = [
            "localhost",
            "127.0.0.1",
            "::1",
            "[::1]"
        ];

        if (!allowedHosts.includes(window.location.hostname)) {
            throw new Error(
                "Automatic GitHub token retrieval is only enabled on localhost."
            );
        }

    }

    function updateLocation() {

        const folder = getTitleFolder(titleInput.value);
        const filename = folder
            ? `${folder}.mp4`
            : "video.mp4";

        locationOutput.textContent = folder
            ? `${VIDEO_DIRECTORY}/${folder}/${filename}`
            : `${VIDEO_DIRECTORY}/enter-a-title/${filename}`;

    }

    function getTitleFolder(title) {

        return title
            .trim()
            .normalize("NFKD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");

    }

    function showFile(file) {

        if (!file || uploading) {
            return;
        }

        if (
            !file.name.toLowerCase().endsWith(".mp4") ||
            (file.type && file.type !== "video/mp4")
        ) {
            setStatus("Choose an MP4 video file.", "error");
            return;
        }

        if (file.size > MAX_FILE_SIZE) {
            setStatus(
                "The video exceeds GitHub's 70 MB upload limit.",
                "error"
            );
            return;
        }

        if (file.size === 0) {
            setStatus("The selected video file is empty.", "error");
            return;
        }

        selectedVideo = file;
        fileName.textContent = file.name;
        fileDetails.textContent =
            `Size: ${formatFileSize(file.size)} | Type: ${file.type || "MP4"}`;
        updateLocation();
        uploadButton.disabled = false;
        setStatus("");

    }

    async function uploadVideo() {

        if (!selectedVideo || uploading) {
            return;
        }

        const title = titleInput.value.trim();
        const category = categoryInput.value.trim();
        const description = descriptionInput.value.trim();
        const folder = getTitleFolder(title);
        const filename = `${folder}.mp4`;
        const isMainVideo = mainVideoInput.checked;

        if (!title || !category || !description) {
            setStatus(
                "Enter a title, category, and description for this video.",
                "error"
            );
            return;
        }

        if (!folder) {
            setStatus(
                "The title must contain at least one letter or number to create its video folder.",
                "error"
            );
            return;
        }

        if (selectedVideo.size > MAX_FILE_SIZE) {
            setStatus(
                "The video exceeds GitHub's 70 MB upload limit.",
                "error"
            );
            return;
        }

        uploading = true;
        uploadButton.disabled = true;
        chooseButton.disabled = true;
        setStatus("Reading repository metadata...");

        let videoSaved = false;
        let metadataSaved = false;
        let tokenRetrieved = false;
        let deletedRootVideoCount = 0;
        const path = `${VIDEO_DIRECTORY}/${folder}/${filename}`;

        try {

            ensureLocalUpload();

            const token = await requestGitHubToken();
            tokenRetrieved = true;

            const [metadataFile, existingVideo, rootVideoFiles] =
                await Promise.all([
                getRepositoryFile(METADATA_PATH, token),
                getRepositoryFile(path, token),
                getRootVideoFiles(token)
            ]);

            const metadata = loadMetadata(metadataFile);
            const removedMainVideo =
                removeRootVideoEntries(metadata);
            const setAsMainVideo =
                isMainVideo || removedMainVideo;

            if (metadata.videos.some(video => video.path === path)) {
                throw new Error(
                    "A video with this title already exists. Use a different title to add another video."
                );
            }

            const entry = {
                title,
                category,
                description,
                filename,
                path,
                mimeType: "video/mp4",
                format: "MP4",
                isMainVideo: setAsMainVideo
            };

            if (path.split("/").length !== 3) {
                throw new Error(
                    "The video must be saved inside a title-named subfolder of videos/."
                );
            }

            setStatus(`Committing ${path} to GitHub...`);

            await saveRepositoryFile(
                path,
                encodeBytesBase64(
                    new Uint8Array(await selectedVideo.arrayBuffer())
                ),
                existingVideo.sha,
                `Upload demo reel video: ${title}`,
                token
            );
            videoSaved = true;

            updateMetadata(metadata, entry, setAsMainVideo);

            setStatus(`Video saved. Updating ${METADATA_PATH}...`);

            const savedMetadata = await saveRepositoryFile(
                METADATA_PATH,
                encodeTextBase64(
                    JSON.stringify(metadata, null, 2) + "\n"
                ),
                metadataFile.sha,
                `Update demo reel metadata: ${title}`,
                token
            );
            metadataSaved = true;

            for (const rootVideo of rootVideoFiles) {
                setStatus(
                    `Removing root-level video ${rootVideo.name}...`
                );
                await deleteRootVideo(rootVideo, token);
                deletedRootVideoCount++;
            }

            setStatus(
                `Saved ${path} and ${METADATA_PATH} to ${OWNER}/${REPOSITORY}. Removed ${deletedRootVideoCount} root-level MP4 file(s).`,
                "success"
            );

            fileDetails.textContent =
                `Committed to branch ${BRANCH}. Commit: ${savedMetadata.commit.sha.slice(0, 7)}`;

            selectedVideo = null;
            videoFile.value = "";
            fileName.textContent = "No file selected";
            uploadButton.disabled = true;

        } catch (error) {

            console.error("[DEMO REEL UPLOAD]", error);

            let message = error.message;

            if (videoSaved && !metadataSaved) {
                message =
                    `The video was committed to ${path}, but metadata could not be saved: ${error.message}`;
            } else if (metadataSaved) {
                message =
                    `The video and JSON were committed, but root-level video cleanup failed after removing ${deletedRootVideoCount} file(s): ${error.message}`;
            }

            setStatus(message, "error");

        } finally {

            if (tokenRetrieved) {
                clearGitHubToken();
            }

            uploading = false;
            chooseButton.disabled = false;
            uploadButton.disabled = !selectedVideo;

        }

    }

    chooseButton.addEventListener("click", () => {
        if (!uploading) {
            videoFile.click();
        }
    });

    videoFile.addEventListener("change", () => {
        if (videoFile.files.length > 0) {
            showFile(videoFile.files[0]);
        }
    });

    fileInfo.addEventListener("dragover", event => {
        event.preventDefault();
        if (!uploading) {
            fileInfo.classList.add("dragover");
        }
    });

    fileInfo.addEventListener("dragleave", event => {
        if (!fileInfo.contains(event.relatedTarget)) {
            fileInfo.classList.remove("dragover");
        }
    });

    fileInfo.addEventListener("drop", event => {
        event.preventDefault();
        fileInfo.classList.remove("dragover");

        if (!uploading && event.dataTransfer.files.length > 0) {
            showFile(event.dataTransfer.files[0]);
        }
    });

    titleInput.addEventListener("input", updateLocation);
    uploadButton.addEventListener("click", uploadVideo);
    updateLocation();

})();
