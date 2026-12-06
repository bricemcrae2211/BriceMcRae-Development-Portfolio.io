
"use strict";

import { requestGitHubToken } from "../../js/account/SIgn-Up/signup-token-retriever.js";

import {
    BRANCH,
    GITHUB_ACCEPT_HEADER,
    GITHUB_API_BASE,
    GITHUB_API_VERSION
} from "../../js/account/SIgn-Up/signup-config.js";

const REPOSITORY_ROOT = new URL("../../", import.meta.url);

const LOCAL_FILE_URL = new URL(
    "ENCdata/textedit/overrides.json",
    REPOSITORY_ROOT
);

const FILE_PATH = "ENCdata/textedit/overrides.json";

let overrides = { version: 1, pages: {} };
let overridesLoaded = false;
let statusTimeout = null;


/* =========================================================
   PAGE IDENTIFICATION
========================================================= */

function getPageKey() {

    const rootPath = decodeURIComponent(REPOSITORY_ROOT.pathname);
    const currentPath = decodeURIComponent(window.location.pathname);

    const relativePath = currentPath.startsWith(rootPath)
        ? currentPath.slice(rootPath.length)
        : currentPath.replace(/^\/+/, "");

    const projectId = new URLSearchParams(window.location.search)
        .get("projectId");

    return projectId
        ? `${relativePath}?projectId=${encodeURIComponent(projectId)}`
        : relativePath;
}

const pageKey = getPageKey();


/* =========================================================
   STYLESHEET
========================================================= */

function addStylesheet() {

    const href = new URL(
        "../Css/portfolio/css/edit-text.css",
        import.meta.url
    ).href;

    if (
        document.querySelector(
            `link[rel="stylesheet"][href="${href}"]`
        )
    ) {
        return;
    }

    const stylesheet = document.createElement("link");

    stylesheet.rel = "stylesheet";
    stylesheet.href = href;

    document.head.appendChild(stylesheet);
}


/* =========================================================
   STATUS MESSAGES
========================================================= */

function showStatus(message, isError = false) {

    let status = document.getElementById("textEditStatus");

    if (!status) {

        status = document.createElement("div");

        status.id = "textEditStatus";
        status.className = "text-edit-status";

        status.setAttribute("role", "status");
        status.setAttribute("aria-live", "polite");
        status.setAttribute("data-text-edit-control", "true");

        document.body.appendChild(status);
    }

    window.clearTimeout(statusTimeout);

    status.textContent = message;

    status.classList.toggle(
        "text-edit-status-error",
        isError
    );

    status.hidden = false;

    if (!isError) {

        statusTimeout = window.setTimeout(() => {
            status.hidden = true;
        }, 4000);
    }
}


/* =========================================================
   OVERRIDE NORMALIZATION
========================================================= */

function normalizeOverrides(value) {

    if (
        !value ||
        typeof value !== "object" ||
        Array.isArray(value) ||
        !value.pages ||
        typeof value.pages !== "object" ||
        Array.isArray(value.pages)
    ) {
        throw new Error(
            "The text override file has an invalid format."
        );
    }

    return {
        version: 1,
        pages: value.pages
    };
}


/* =========================================================
   LOAD LOCAL OVERRIDES
========================================================= */

async function loadLocalOverrides() {

    const response = await fetch(LOCAL_FILE_URL, {
        cache: "no-store"
    });

    if (!response.ok) {

        throw new Error(
            `Could not load local text overrides (HTTP ${response.status}).`
        );
    }

    overrides = normalizeOverrides(await response.json());

    overridesLoaded = true;

    applyOverrides();
}


/* =========================================================
   APPLY OVERRIDES
========================================================= */

function isEditable(element) {

    if (
        !(element instanceof HTMLElement) ||
        !element.isConnected ||
        element.childElementCount > 0 ||
        !element.textContent.trim() ||
        element.closest("[data-text-edit-control]")
    ) {
        return false;
    }

    return true;
}


function applyOverrides() {

    if (!overridesLoaded) {
        return;
    }

    const pageOverrides = overrides.pages[pageKey] || {};

    for (const [selector, value] of Object.entries(pageOverrides)) {

        if (typeof value !== "string") {
            continue;
        }

        let elements;

        try {

            elements = document.querySelectorAll(selector);

        } catch (error) {

            console.error(
                `[EDIT TEXT] Invalid saved selector "${selector}":`,
                error
            );

            continue;
        }

        elements.forEach(element => {

            if (
                isEditable(element) &&
                element.textContent !== value
            ) {
                element.textContent = value;
            }

        });
    }
}


/* =========================================================
   GITHUB API
========================================================= */

function encodePath(path) {

    return path
        .split("/")
        .map(segment => encodeURIComponent(segment))
        .join("/");
}


function getApiUrl(query = "") {

    return `${GITHUB_API_BASE}${encodePath(FILE_PATH)}${query}`;
}


function getHeaders(token = "") {

    const headers = {
        Accept: GITHUB_ACCEPT_HEADER,
        "X-GitHub-Api-Version": GITHUB_API_VERSION
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    return headers;
}


async function getErrorMessage(response) {

    let result = {};

    try {

        result = await response.json();

    } catch {
        // Use the HTTP status when GitHub has no JSON error body.
    }

    return result.message ||
        `GitHub request failed (HTTP ${response.status}).`;
}


/* =========================================================
   BASE64 ENCODING / DECODING
========================================================= */

function decodeBase64Json(content) {

    const binary = window.atob(
        content.replace(/\s/g, "")
    );

    const bytes = Uint8Array.from(
        binary,
        character => character.charCodeAt(0)
    );

    return normalizeOverrides(
        JSON.parse(new TextDecoder().decode(bytes))
    );
}


function encodeBase64(value) {

    const bytes = new TextEncoder().encode(value);

    let binary = "";

    bytes.forEach(byte => {
        binary += String.fromCharCode(byte);
    });

    return window.btoa(binary);
}


/* =========================================================
   READ REMOTE OVERRIDES
========================================================= */

async function readRemoteOverrides(token) {

    const response = await fetch(
        getApiUrl(`?ref=${encodeURIComponent(BRANCH)}`),
        {
            headers: getHeaders(token),
            cache: "no-store"
        }
    );

    if (response.status === 404) {

        return {
            sha: null,
            data: {
                version: 1,
                pages: {}
            }
        };
    }

    if (!response.ok) {
        throw new Error(await getErrorMessage(response));
    }

    const file = await response.json();

    if (
        typeof file.sha !== "string" ||
        typeof file.content !== "string"
    ) {
        throw new Error(
            "GitHub returned an invalid text override file."
        );
    }

    return {
        sha: file.sha,
        data: decodeBase64Json(file.content)
    };
}


/* =========================================================
   MERGE OVERRIDES
========================================================= */

function mergeOverrides(remote, local, selector, value) {

    const pages = { ...remote.pages };

    for (const [key, pageValues] of Object.entries(local.pages)) {

        pages[key] = {
            ...(pages[key] || {}),
            ...pageValues
        };
    }

    pages[pageKey] = {

        ...(remote.pages[pageKey] || {}),
        ...(local.pages[pageKey] || {}),

        [selector]: value
    };

    return {
        version: 1,
        pages
    };
}


/* =========================================================
   SAVE OVERRIDE TO GITHUB
========================================================= */

async function saveOverride(selector, value) {

    if (!overridesLoaded) {

        throw new Error(
            "Local text overrides have not loaded yet."
        );
    }

    const token = await requestGitHubToken();

    const remote = await readRemoteOverrides(token);

    const nextOverrides = mergeOverrides(
        remote.data,
        overrides,
        selector,
        value
    );

    const body = {

        message: "Update editable website text",

        content: encodeBase64(
            `${JSON.stringify(nextOverrides, null, 2)}\n`
        ),

        branch: BRANCH
    };

    if (remote.sha) {
        body.sha = remote.sha;
    }

    const response = await fetch(getApiUrl(), {

        method: "PUT",

        headers: {
            ...getHeaders(token),
            "Content-Type": "application/json"
        },

        body: JSON.stringify(body)
    });

    if (!response.ok) {
        throw new Error(await getErrorMessage(response));
    }

    overrides = nextOverrides;

    applyOverrides();

    showStatus("Text saved to the GitHub repository.");
}


/* =========================================================
   INITIALIZATION
========================================================= */

function initialize() {

    addStylesheet();

    new MutationObserver(() => {

        applyOverrides();

    }).observe(document.body, {

        childList: true,
        subtree: true

    });

    loadLocalOverrides().catch(error => {

        console.error(
            "[EDIT TEXT] Could not load local overrides:",
            error
        );

        showStatus(error.message, true);
    });
}


/* =========================================================
   START
========================================================= */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initialize,
        { once: true }
    );

} else {

    initialize();
}
