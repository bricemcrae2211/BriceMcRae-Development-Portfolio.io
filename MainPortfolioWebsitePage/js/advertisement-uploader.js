"use strict";

import {
    requestGitHubToken,
    clearGitHubToken
} from "../../js/account/SIgn-Up/signup-token-retriever.js";

import {
    OWNER,
    REPOSITORY,
    BRANCH,
    GITHUB_API_BASE,
    GITHUB_API_VERSION,
    GITHUB_ACCEPT_HEADER
} from "../../js/account/SIgn-Up/signup-config.js";

(() => {
    const AD_CONFIG_PATH = "advertisements/ads.json";
    const IMAGE_FOLDER = "advertisements/banners";
    const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
    const MINIMUM_ASPECT_RATIO = 1.05;
    const MAXIMUM_ASPECT_RATIO = 10;
    const MAXIMUM_AD_DIMENSIONS = {
        horizontal: { width: 1920, height: 1080 },
        vertical: { width: 1080, height: 1920 }
    };
    const ALLOWED_IMAGE_TYPES = new Map([
        ["image/jpeg", "jpg"],
        ["image/png", "png"],
        ["image/webp", "webp"]
    ]);
    const ROOT_URL = new URL("../../", import.meta.url);
    const CONFIG_URL = new URL(AD_CONFIG_PATH, ROOT_URL);
    const CONTENTS_API = GITHUB_API_BASE.replace(/\/+$/, "");

    const pageStatus = document.getElementById("pageStatus");
    const accessDenied = document.getElementById("accessDenied");
    const adsAdminPanel = document.getElementById("adsAdminPanel");
    const accessMessage = document.getElementById("accessMessage");
    const uploadForm = document.getElementById("adUploadForm");
    const orientationInput = document.getElementById("adOrientation");
    const imageInput = document.getElementById("adImage");
    const linkInput = document.getElementById("adLink");
    const altInput = document.getElementById("adAlt");
    const preview = document.getElementById("adPreview");
    const previewImage = document.getElementById("adPreviewImage");
    const imageDimensions = document.getElementById("adImageDimensions");
    const formStatus = document.getElementById("formStatus");
    const uploadButton = document.getElementById("uploadAdButton");
    const refreshButton = document.getElementById("refreshAdsButton");
    const configuredAds = document.getElementById("configuredAds");
    const horizontalAdsList = document.getElementById("horizontalAdsList");
    const verticalAdsList = document.getElementById("verticalAdsList");

    let currentAds = [];
    let selectedFile = null;
    let selectedImageOrientation = "";
    let previewURL = "";
    let imageSelectionVersion = 0;
    let isBusy = false;

    function isAdminEnabled() {
        const account = window.AccountStatus;

        return (
            account?.isSignedIn === true &&
            account?.isanadmin === true &&
            account?.isadmin === true
        );
    }

    function setStatus(element, message, status = "info") {
        if (!element) {
            return;
        }

        element.textContent = message;
        element.dataset.status = status;
    }

    function validateAdDimensions(width, height, orientation) {
        if (width === height) {
            return "Square images are not valid ad banners.";
        }

        const actualOrientation =
            width > height ? "horizontal" : "vertical";

        if (actualOrientation !== orientation) {
            return `This image is ${actualOrientation}, not ${orientation}.`;
        }

        const maximum = MAXIMUM_AD_DIMENSIONS[orientation];
        const aspectRatio = orientation === "horizontal"
            ? width / height
            : height / width;

        if (
            aspectRatio < MINIMUM_ASPECT_RATIO ||
            aspectRatio > MAXIMUM_ASPECT_RATIO
        ) {
            return (
                `${orientation} ads must have an aspect ratio between ` +
                `${MINIMUM_ASPECT_RATIO}:1 and ${MAXIMUM_ASPECT_RATIO}:1.`
            );
        }

        if (width > maximum.width || height > maximum.height) {
            return (
                `${orientation} ads cannot exceed ` +
                `${maximum.width} × ${maximum.height} pixels.`
            );
        }

        return "";
    }

    function updateControls() {
        const enabled = isAdminEnabled();

        if (uploadButton) {
            uploadButton.disabled =
                isBusy ||
                !enabled ||
                !selectedFile ||
                selectedImageOrientation !== orientationInput.value ||
                !linkInput.value.trim();
        }

        if (refreshButton) {
            refreshButton.disabled = isBusy || !enabled;
        }

        configuredAds
            ?.querySelectorAll("[data-remove-index]")
            .forEach(button => {
                button.disabled = isBusy || !enabled;
            });
    }

    function encodePath(path) {
        return path
            .split("/")
            .map(encodeURIComponent)
            .join("/");
    }

    function repositoryFileURL(path) {
        return (
            `${CONTENTS_API}/${encodePath(path)}` +
            `?ref=${encodeURIComponent(BRANCH)}`
        );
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
        let result = {};

        if (responseText) {
            try {
                result = JSON.parse(responseText);
            } catch {
                throw new Error(
                    `GitHub returned an unreadable response (HTTP ${response.status}).`
                );
            }
        }

        if (!response.ok) {
            if (response.status === 401) {
                clearGitHubToken();
            }

            throw new Error(
                result.message ||
                `GitHub request failed (HTTP ${response.status}).`
            );
        }

        return result;
    }

    async function getRepositoryFile(path, token) {
        const response = await fetch(repositoryFileURL(path), {
            method: "GET",
            headers: getHeaders(token),
            cache: "no-store"
        });

        if (response.status === 404) {
            return null;
        }

        return readResponse(response);
    }

    function decodeBase64Text(value) {
        const binary = atob(value.replace(/\s/g, ""));
        const bytes = new Uint8Array(binary.length);

        for (let index = 0; index < binary.length; index++) {
            bytes[index] = binary.charCodeAt(index);
        }

        return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    }

    function bytesToBase64(bytes) {
        const chunkSize = 0x8000;
        let binary = "";

        for (let index = 0; index < bytes.length; index += chunkSize) {
            binary += String.fromCharCode(
                ...bytes.subarray(index, index + chunkSize)
            );
        }

        return btoa(binary);
    }

    async function encodeContent(content, isBinary) {
        const bytes = isBinary
            ? new Uint8Array(await content.arrayBuffer())
            : new TextEncoder().encode(content);

        return bytesToBase64(bytes);
    }

    async function saveRepositoryFile(path, content, token, sha, isBinary) {
        const body = {
            message: `Update advertisement file: ${path}`,
            content: await encodeContent(content, isBinary),
            branch: BRANCH
        };

        if (sha) {
            body.sha = sha;
        }

        const response = await fetch(
            `${CONTENTS_API}/${encodePath(path)}`,
            {
                method: "PUT",
                headers: getHeaders(token),
                body: JSON.stringify(body)
            }
        );

        return readResponse(response);
    }

    function parseConfiguration(record) {
        if (!record) {
            return { ads: [] };
        }

        if (typeof record.content !== "string" || !record.content.trim()) {
            throw new Error("The ads.json file has no readable content.");
        }

        let config;

        try {
            config = JSON.parse(decodeBase64Text(record.content));
        } catch (error) {
            throw new Error(
                `The ads.json file is invalid: ${error.message}`
            );
        }

        if (!config || !Array.isArray(config.ads)) {
            throw new Error("The ads.json file must contain an ads array.");
        }

        return config;
    }

    function normalizeImagePath(value) {
        if (typeof value !== "string" || !value.trim()) {
            throw new Error("The ad image path is missing.");
        }

        const parts = value
            .trim()
            .replace(/\\/g, "/")
            .split("/");

        if (
            parts.length < 1 ||
            parts.length > 2 ||
            parts.some(part =>
                !part ||
                part === "." ||
                part === ".." ||
                /%2f|%5c/i.test(part)
            )
        ) {
            throw new Error(
                "Ad images must be in advertisements/ or one direct subfolder."
            );
        }

        return parts
            .map(encodeURIComponent)
            .join("/");
    }

    function getAdImageURL(imagePath) {
        const encodedPath = normalizeImagePath(imagePath);

        return new URL(
            `advertisements/${encodedPath}`,
            ROOT_URL
        ).href;
    }

    function normalizeLink(value) {
        if (typeof value !== "string" || !value.trim()) {
            throw new Error("Enter a destination link.");
        }

        const rawLink = value.trim();
        const url = new URL(rawLink, ROOT_URL);

        if (url.protocol !== "http:" && url.protocol !== "https:") {
            throw new Error("Destination links must use HTTP or HTTPS.");
        }

        return rawLink;
    }

    function renderAds(ads) {
        function renderGroup(list, orientation) {
            list.replaceChildren();

            const matchingAds = ads
                .map((ad, index) => ({ ad, index }))
                .filter(({ ad }) =>
                    (ad.orientation === "vertical"
                        ? "vertical"
                        : "horizontal") === orientation
                );

            if (!matchingAds.length) {
                const emptyItem = document.createElement("li");
                emptyItem.className = "empty-ad-list";
                emptyItem.textContent =
                    `Not filled — add a ${orientation} ad to fill this placement.`;
                list.appendChild(emptyItem);
                return;
            }

            matchingAds.forEach(({ ad, index }) => {
                const item = document.createElement("li");
                item.className = "ad-list-item";

                const image = document.createElement("img");
                image.className = "ad-list-image";
                image.alt = String(ad.alt || "Configured advertisement");

                const warning = document.createElement("p");
                warning.className = "ad-validation-error";
                warning.setAttribute("role", "status");
                warning.hidden = true;

                image.onload = function () {
                    const issue =
                        ad.orientation &&
                        ad.orientation !== "horizontal" &&
                        ad.orientation !== "vertical"
                            ? "The saved ad orientation is invalid."
                            : validateAdDimensions(
                                image.naturalWidth,
                                image.naturalHeight,
                                orientation
                            );

                    if (issue) {
                        warning.hidden = false;
                        warning.textContent =
                            `${issue} Remove or replace this ad.`;
                    }
                };

                image.onerror = function () {
                    image.hidden = true;
                    warning.hidden = false;
                    warning.textContent =
                        "This banner image could not be loaded. Remove or replace this ad.";
                };

                try {
                    image.src = getAdImageURL(ad.image);
                } catch (error) {
                    image.hidden = true;
                    warning.hidden = false;
                    warning.textContent =
                        "This banner image path is invalid. Remove or replace this ad.";
                    console.warn(
                        "[ADVERTISEMENT UPLOADER] Invalid configured image:",
                        error.message
                    );
                }

                const details = document.createElement("div");
                details.className = "ad-list-details";

                const description = document.createElement("p");
                description.textContent =
                    String(ad.alt || ad.id || `Ad ${index + 1}`);

                const imagePath = document.createElement("code");
                imagePath.textContent =
                    String(ad.image || "Missing image path");

                const link = document.createElement("a");
                link.textContent =
                    String(ad.link || "Missing destination link");
                link.href = "#";
                link.addEventListener("click", event => {
                    event.preventDefault();

                    try {
                        link.href = normalizeLink(ad.link);
                        window.open(
                            link.href,
                            "_blank",
                            "noopener,noreferrer"
                        );
                    } catch (error) {
                        setStatus(formStatus, error.message, "error");
                    }
                });

                details.append(description, imagePath, link, warning);

                const removeButton = document.createElement("button");
                removeButton.type = "button";
                removeButton.textContent = "Remove";
                removeButton.setAttribute(
                    "aria-label",
                    `Remove ${description.textContent}`
                );
                removeButton.dataset.removeIndex = String(index);

                item.append(image, details, removeButton);
                list.appendChild(item);
            });
        }

        renderGroup(horizontalAdsList, "horizontal");
        renderGroup(verticalAdsList, "vertical");

        updateControls();
    }

    async function loadPublicConfiguration() {
        const response = await fetch(CONFIG_URL, {
            cache: "no-store"
        });

        if (response.status === 404) {
            currentAds = [];
            renderAds(currentAds);
            setStatus(
                pageStatus,
                "No ads.json file exists yet. The first upload will create it.",
                "info"
            );
            return;
        }

        if (!response.ok) {
            throw new Error(
                `Could not read ads.json (HTTP ${response.status}).`
            );
        }

        const config = await response.json();

        if (!config || !Array.isArray(config.ads)) {
            throw new Error("The ads.json file must contain an ads array.");
        }

        currentAds = config.ads;
        renderAds(currentAds);
        setStatus(
            pageStatus,
            `${currentAds.length} configured ad${currentAds.length === 1 ? "" : "s"} loaded.`,
            "success"
        );
    }

    async function readRepositoryConfiguration(token) {
        const record = await getRepositoryFile(AD_CONFIG_PATH, token);

        return {
            record,
            config: parseConfiguration(record)
        };
    }

    function createFileName(extension) {
        const randomPart = Math.random()
            .toString(36)
            .slice(2, 10);

        return `ad-${Date.now().toString(36)}-${randomPart}.${extension}`;
    }

    function readImageDimensions(src) {
        return new Promise(resolve => {
            const image = new Image();

            image.onload = function () {
                resolve({
                    width: image.naturalWidth,
                    height: image.naturalHeight
                });
            };

            image.onerror = function () {
                resolve(null);
            };

            image.src = src;
        });
    }

    function revokePreviewURL() {
        if (previewURL) {
            URL.revokeObjectURL(previewURL);
            previewURL = "";
        }
    }

    async function handleFileSelection() {
        const selectionVersion = ++imageSelectionVersion;
        revokePreviewURL();
        selectedFile = imageInput.files?.[0] || null;
        selectedImageOrientation = "";
        preview.hidden = true;
        previewImage.removeAttribute("src");
        imageDimensions.textContent = "";

        if (!selectedFile) {
            setStatus(formStatus, "");
            updateControls();
            return;
        }

        if (!ALLOWED_IMAGE_TYPES.has(selectedFile.type)) {
            selectedFile = null;
            setStatus(
                formStatus,
                "Choose a JPG, PNG, or WebP image.",
                "error"
            );
            updateControls();
            return;
        }

        if (selectedFile.size > MAX_IMAGE_SIZE) {
            selectedFile = null;
            setStatus(
                formStatus,
                "The image must be 10 MB or smaller.",
                "error"
            );
            updateControls();
            return;
        }

        const selectionURL = URL.createObjectURL(selectedFile);
        previewURL = selectionURL;
        const dimensions = await readImageDimensions(selectionURL);

        if (selectionVersion !== imageSelectionVersion) {
            URL.revokeObjectURL(selectionURL);
            return;
        }

        if (!dimensions) {
            selectedFile = null;
            revokePreviewURL();
            setStatus(
                formStatus,
                "The selected image could not be opened.",
                "error"
            );
            updateControls();
            return;
        }

        previewImage.src = selectionURL;
        preview.hidden = false;
        imageDimensions.textContent =
            `${dimensions.width} × ${dimensions.height}`;
        const imageOrientation =
            dimensions.width === dimensions.height
                ? ""
                : dimensions.width > dimensions.height
                    ? "horizontal"
                    : "vertical";
        const dimensionError = imageOrientation
            ? validateAdDimensions(
                dimensions.width,
                dimensions.height,
                imageOrientation
            )
            : "";

        if (!imageOrientation) {
            selectedImageOrientation = "";
            setStatus(
                formStatus,
                "Choose a landscape horizontal image or portrait vertical image.",
                "error"
            );
        } else if (dimensionError) {
            selectedImageOrientation = "";
            setStatus(
                formStatus,
                dimensionError,
                "error"
            );
        } else if (imageOrientation !== orientationInput.value) {
            selectedImageOrientation = imageOrientation;
            setStatus(
                formStatus,
                `This image is ${imageOrientation}; select the matching placement or choose another image.`,
                "error"
            );
        } else {
            selectedImageOrientation = imageOrientation;
            setStatus(
                formStatus,
                `${imageOrientation} banner ready to upload.`,
                "success"
            );
        }

        updateControls();
    }

    async function uploadAd(event) {
        event.preventDefault();

        if (!isAdminEnabled()) {
            setStatus(
                formStatus,
                "Administrator mode is required to upload ads.",
                "error"
            );
            updateControls();
            return;
        }

        if (
            isBusy ||
            !selectedFile ||
            selectedImageOrientation !== orientationInput.value
        ) {
            return;
        }

        let destinationLink;
        try {
            destinationLink = normalizeLink(linkInput.value);
        } catch (error) {
            setStatus(formStatus, error.message, "error");
            return;
        }

        const extension = ALLOWED_IMAGE_TYPES.get(selectedFile.type);
        const filename = createFileName(extension);
        const imagePath = `${IMAGE_FOLDER}/${filename}`;
        const ad = {
            id: filename.replace(/\.[^.]+$/, ""),
            image: `banners/${filename}`,
            orientation: orientationInput.value,
            link: destinationLink,
            alt: altInput.value.trim() || selectedFile.name
        };

        isBusy = true;
        updateControls();
        setStatus(formStatus, "Requesting repository access...");

        let imageUploaded = false;

        try {
            const token = await requestGitHubToken();

            setStatus(formStatus, "Uploading banner image...");
            await saveRepositoryFile(
                imagePath,
                selectedFile,
                token,
                null,
                true
            );
            imageUploaded = true;

            setStatus(formStatus, "Updating ads.json...");
            const { record, config } =
                await readRepositoryConfiguration(token);
            config.ads.push(ad);

            await saveRepositoryFile(
                AD_CONFIG_PATH,
                JSON.stringify(config, null, 2) + "\n",
                token,
                record?.sha || null,
                false
            );

            currentAds = config.ads;
            renderAds(currentAds);
            uploadForm.reset();
            selectedFile = null;
            selectedImageOrientation = "";
            imageSelectionVersion++;
            revokePreviewURL();
            preview.hidden = true;
            previewImage.removeAttribute("src");
            imageDimensions.textContent = "";
            setStatus(formStatus, "Ad uploaded and added to ads.json.", "success");
        } catch (error) {
            console.error("[ADVERTISEMENT UPLOADER] Upload failed:", error);

            const partialUploadMessage = imageUploaded
                ? " The image was uploaded, but ads.json was not updated; the image may remain unused in advertisements/banners/."
                : "";

            setStatus(
                formStatus,
                `${error.message}${partialUploadMessage}`,
                "error"
            );
        } finally {
            isBusy = false;
            updateControls();
        }
    }

    async function removeAd(index) {
        if (!isAdminEnabled()) {
            setStatus(
                pageStatus,
                "Administrator mode is required to edit ads.json.",
                "error"
            );
            updateControls();
            return;
        }

        const displayedAd = currentAds[index];

        if (!displayedAd) {
            setStatus(pageStatus, "The selected ad no longer exists.", "error");
            return;
        }

        if (!window.confirm(
            "Remove this ad from ads.json? Its image file will remain in the repository."
        )) {
            return;
        }

        isBusy = true;
        updateControls();
        setStatus(pageStatus, "Updating ads.json...");

        try {
            const token = await requestGitHubToken();
            const { record, config } =
                await readRepositoryConfiguration(token);
            const targetID = String(displayedAd.id || "");
            const targetJSON = JSON.stringify(displayedAd);
            const configIndex = config.ads.findIndex(ad =>
                targetID
                    ? String(ad.id || "") === targetID
                    : JSON.stringify(ad) === targetJSON
            );

            if (configIndex < 0) {
                throw new Error(
                    "The ad list changed. Refresh the list and try again."
                );
            }

            config.ads.splice(configIndex, 1);
            await saveRepositoryFile(
                AD_CONFIG_PATH,
                JSON.stringify(config, null, 2) + "\n",
                token,
                record?.sha || null,
                false
            );

            currentAds = config.ads;
            renderAds(currentAds);
            setStatus(
                pageStatus,
                "Ad removed from ads.json. Its image remains in advertisements/banners/.",
                "success"
            );
        } catch (error) {
            console.error("[ADVERTISEMENT UPLOADER] Removal failed:", error);
            setStatus(pageStatus, error.message, "error");
        } finally {
            isBusy = false;
            updateControls();
        }
    }

    function showAccessState() {
        const authorized = isAdminEnabled();
        accessDenied.hidden = authorized;
        adsAdminPanel.hidden = !authorized;

        if (!authorized) {
            setStatus(
                pageStatus,
                "Administrator access is required.",
                "error"
            );
            accessMessage.textContent =
                "Sign in as an administrator and enable admin mode on the portfolio page, then return here.";
            return false;
        }

        return true;
    }

    async function initialize() {
        if (!window.AccountStatus) {
            setStatus(
                pageStatus,
                "Account status could not be loaded. Refresh the page and try again.",
                "error"
            );
            return;
        }

        if (!showAccessState()) {
            return;
        }

        try {
            await loadPublicConfiguration();
        } catch (error) {
            console.error(
                "[ADVERTISEMENT UPLOADER] Configuration load failed:",
                error
            );
            setStatus(pageStatus, error.message, "error");
        }

        updateControls();
    }

    imageInput.addEventListener("change", handleFileSelection);
    linkInput.addEventListener("input", updateControls);
    orientationInput.addEventListener("change", function () {
        if (
            selectedImageOrientation &&
            selectedImageOrientation !== orientationInput.value
        ) {
            setStatus(
                formStatus,
                `Choose a ${orientationInput.value} image for this placement.`,
                "error"
            );
        } else if (selectedImageOrientation) {
            setStatus(
                formStatus,
                `${selectedImageOrientation} banner ready to upload.`,
                "success"
            );
        }

        updateControls();
    });
    uploadForm.addEventListener("submit", uploadAd);

    refreshButton.addEventListener("click", async function () {
        if (!isAdminEnabled() || isBusy) {
            return;
        }

        setStatus(pageStatus, "Refreshing configured ads...");

        try {
            await loadPublicConfiguration();
        } catch (error) {
            setStatus(pageStatus, error.message, "error");
        }
    });

    configuredAds.addEventListener("click", function (event) {
        const button = event.target.closest("[data-remove-index]");

        if (!button) {
            return;
        }

        const index = Number(button.dataset.removeIndex);

        if (Number.isInteger(index)) {
            removeAd(index);
        }
    });

    window.addEventListener("accountStatusChanged", function () {
        if (showAccessState()) {
            loadPublicConfiguration().catch(error => {
                setStatus(pageStatus, error.message, "error");
            });
        }

        updateControls();
    });

    initialize();
})();
