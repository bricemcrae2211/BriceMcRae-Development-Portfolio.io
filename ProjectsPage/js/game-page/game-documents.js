"use strict";

import {
    BRANCH,
    GITHUB_ACCEPT_HEADER,
    GITHUB_API_BASE,
    GITHUB_API_VERSION
} from "../../../js/account/SIgn-Up/signup-config.js";
import { getProjectContext } from "./game-project-context.js";

const DOCUMENT_TYPE_LABELS = {
    ".doc": "Word document",
    ".docx": "Word document",
    ".ppt": "PowerPoint presentation",
    ".pptx": "PowerPoint presentation",
    ".xls": "Excel spreadsheet",
    ".xlsx": "Excel spreadsheet",
    ".pdf": "PDF document",
    ".odt": "OpenDocument text",
    ".odp": "OpenDocument presentation",
    ".ods": "OpenDocument spreadsheet",
    ".rtf": "Rich Text document",
    ".txt": "Text file",
    ".md": "Markdown document",
    ".csv": "CSV file",
    ".zip": "ZIP archive"
};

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

async function loadDirectory(path) {
    const response = await fetch(apiURL(path), {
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
        throw new Error(`GitHub returned an invalid folder at "${path}".`);
    }

    return entries;
}

async function loadProjectDocuments(projectFolderPath) {
    const rootPath = `${projectFolderPath}/documents`;
    const visitedDirectories = new Set();
    const documentFiles = [];

    async function readDirectory(path) {
        if (visitedDirectories.has(path)) {
            return;
        }

        visitedDirectories.add(path);
        const entries = await loadDirectory(path);

        const nestedDirectories = entries
            .filter(entry =>
                entry?.type === "dir" &&
                typeof entry.path === "string"
            )
            .map(entry => readDirectory(entry.path));

        entries.forEach(entry => {
            if (
                entry?.type !== "file" ||
                typeof entry.name !== "string" ||
                typeof entry.path !== "string" ||
                typeof entry.download_url !== "string"
            ) {
                return;
            }

            const url = new URL(entry.download_url);

            if (
                url.protocol !== "https:" ||
                url.hostname !== "raw.githubusercontent.com"
            ) {
                throw new Error(
                    `Document "${entry.name}" has an invalid GitHub URL.`
                );
            }

            documentFiles.push({
                name: entry.name,
                path: entry.path,
                size: Number(entry.size) || 0,
                url: url.href
            });
        });

        await Promise.all(nestedDirectories);
    }

    await readDirectory(rootPath);

    const uniqueFiles = new Map(
        documentFiles.map(file => [file.path.toLowerCase(), file])
    );

    return Array.from(uniqueFiles.values()).sort((left, right) =>
        left.path.localeCompare(right.path, undefined, {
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

function getDocumentType(fileName) {
    const extension = fileName.match(/\.[^.]+$/)?.[0].toLowerCase();
    return DOCUMENT_TYPE_LABELS[extension] ||
        (extension ? `${extension.slice(1).toUpperCase()} file` : "File");
}

function renderDocuments(section, files) {
    const container = document.createElement("div");
    container.className = "project-documents";

    if (files.length === 0) {
        const emptyMessage = document.createElement("p");
        emptyMessage.className = "project-documents-empty";
        emptyMessage.textContent =
            "No documents have been uploaded for this project.";
        container.appendChild(emptyMessage);
    } else {
        files.forEach(file => {
            const item = document.createElement("article");
            item.className = "project-document-item";

            const information = document.createElement("div");
            information.className = "project-document-information";

            const name = document.createElement("h3");
            name.textContent = file.name;

            const type = document.createElement("p");
            type.className = "project-document-type";
            type.textContent = getDocumentType(file.name);

            const size = formatFileSize(file.size);
            information.append(name, type);

            if (size) {
                const fileSize = document.createElement("span");
                fileSize.className = "project-document-size";
                fileSize.textContent = size;
                type.append(" · ", fileSize);
            }

            const link = document.createElement("a");
            link.className = "project-document-link";
            link.href = file.url;
            link.download = file.name;
            link.textContent = "Download";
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

    const section = document.querySelector("#documents");

    if (!section || section.dataset.documentsLoaded === "true") {
        return false;
    }

    const projectContext = getProjectContext();
    section.dataset.documentsLoaded = "true";

    const status = document.createElement("p");
    status.className = "project-documents-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.textContent = "Loading project documents...";
    section.appendChild(status);

    try {
        const files = await loadProjectDocuments(
            projectContext.projectFolderPath
        );

        status.remove();
        renderDocuments(section, files);
    } catch (error) {
        status.textContent =
            `Could not load project documents: ${error.message}`;
        console.error("[Project Documents] Load failed:", error);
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
        const section = document.querySelector("#documents");

        if (!section || initializationStarted) {
            return;
        }

        initializationStarted = true;

        initialize().catch(error => {
            let status = section.querySelector(".project-documents-status");

            if (!status) {
                status = document.createElement("p");
                status.className = "project-documents-status";
                status.setAttribute("role", "status");
                section.appendChild(status);
            }

            status.textContent =
                `Documents could not be initialized: ${error.message}`;
            console.error(
                "[Project Documents] Initialization failed:",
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
