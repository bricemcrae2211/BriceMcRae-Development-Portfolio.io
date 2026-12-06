"use strict";

import {
    BRANCH,
    GITHUB_ACCEPT_HEADER,
    GITHUB_API_BASE,
    GITHUB_API_VERSION
} from "../../../js/account/SIgn-Up/signup-config.js";
import { getProjectContext } from "./game-project-context.js";

function encodePath(path) {
    return path
        .split("/")
        .map(segment => encodeURIComponent(segment))
        .join("/");
}

function apiURL(path) {
    return (
        GITHUB_API_BASE +
        encodePath(path) +
        `?ref=${encodeURIComponent(BRANCH)}`
    );
}

async function getErrorMessage(response) {
    let result = {};

    try {
        result = await response.json();
    } catch {
        // Fall back to the HTTP status when GitHub has no JSON error body.
    }

    return result.message ||
        `GitHub request failed (HTTP ${response.status}).`;
}

async function loadProjectDownloads(projectFolderPath) {
    const downloadsPath = `${projectFolderPath}/downloads`;
    const response = await fetch(apiURL(downloadsPath), {
        headers: {
            Accept: GITHUB_ACCEPT_HEADER,
            "X-GitHub-Api-Version": GITHUB_API_VERSION
        },
        cache: "no-store"
    });

    if (response.status === 404) {
        return [];
    }

    if (!response.ok) {
        throw new Error(await getErrorMessage(response));
    }

    const entries = await response.json();

    if (!Array.isArray(entries)) {
        throw new Error("GitHub returned an invalid downloads folder.");
    }

    return entries
        .filter(entry =>
            entry?.type === "file" &&
            typeof entry.name === "string" &&
            typeof entry.download_url === "string"
        )
        .map(entry => {
            const url = new URL(entry.download_url);

            if (
                url.protocol !== "https:" ||
                url.hostname !== "raw.githubusercontent.com"
            ) {
                throw new Error(
                    `Download "${entry.name}" has an invalid GitHub URL.`
                );
            }

            return {
                name: entry.name,
                path: entry.path,
                size: Number(entry.size) || 0,
                url: url.href
            };
        })
        .sort((left, right) =>
            left.name.localeCompare(right.name, undefined, {
                sensitivity: "base"
            })
        );
}

function formatFileSize(size) {
    if (!size) {
        return "";
    }

    const units = ["B", "KB", "MB", "GB"];
    let value = size;
    let unitIndex = 0;

    while (value >= 1024 && unitIndex < units.length - 1) {
        value /= 1024;
        unitIndex++;
    }

    return `${value.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function renderDownloads(section, files) {
    const container = document.createElement("div");
    container.className = "project-downloads";

    if (files.length === 0) {
        const emptyMessage = document.createElement("p");
        emptyMessage.className = "project-downloads-empty";
        emptyMessage.textContent =
            "No downloads have been uploaded for this project.";
        container.appendChild(emptyMessage);
    } else {
        files.forEach(file => {
            const item = document.createElement("article");
            item.className = "project-download-item";

            const information = document.createElement("div");
            information.className = "project-download-information";

            const name = document.createElement("h3");
            name.textContent = file.name;
            information.appendChild(name);

            const size = formatFileSize(file.size);
            if (size) {
                const fileSize = document.createElement("p");
                fileSize.className = "project-download-size";
                fileSize.textContent = size;
                information.appendChild(fileSize);
            }

            const link = document.createElement("a");
            link.className = "project-download-link";
            link.href = file.url;
            link.download = file.name;
            link.textContent = /\.zip$/i.test(file.name)
                ? "Download ZIP"
                : "Download";
            link.setAttribute(
                "aria-label",
                `Download ${file.name}`
            );

            item.append(information, link);
            container.appendChild(item);
        });
    }

    section.appendChild(container);
}

async function initialize() {
    if (window.ProjectIDLoadPromise) {
        await window.ProjectIDLoadPromise;
    }

    const section = document.querySelector("#downloads");

    if (!section || section.dataset.downloadsLoaded === "true") {
        return false;
    }

    const projectContext = getProjectContext();
    section.dataset.downloadsLoaded = "true";

    const status = document.createElement("p");
    status.className = "project-downloads-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.textContent = "Loading project downloads...";
    section.appendChild(status);

    try {
        const files = await loadProjectDownloads(
            projectContext.projectFolderPath
        );

        status.remove();
        renderDownloads(section, files);
    } catch (error) {
        status.textContent =
            `Could not load project downloads: ${error.message}`;
        console.error("[Project Downloads] Load failed:", error);
    }

    return true;
}

function start() {
    let initializationStarted = false;
    const observer = new MutationObserver(tryInitialize);

    observer.observe(document.documentElement, {
        childList: true,
        subtree: true
    });

    function tryInitialize() {
        const section = document.querySelector("#downloads");

        if (!section || initializationStarted) {
            return;
        }

        initializationStarted = true;

        initialize().catch(error => {
            let status = section.querySelector(".project-downloads-status");

            if (!status) {
                status = document.createElement("p");
                status.className = "project-downloads-status";
                status.setAttribute("role", "status");
                section.appendChild(status);
            }

            status.textContent =
                `Downloads could not be initialized: ${error.message}`;
            console.error(
                "[Project Downloads] Initialization failed:",
                error
            );
        }).finally(() => {
            observer.disconnect();
        });
    }

    tryInitialize();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
    start();
}
