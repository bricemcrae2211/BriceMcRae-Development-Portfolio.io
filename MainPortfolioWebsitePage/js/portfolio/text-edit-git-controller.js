
"use strict";

import {
    requestGitHubToken
} from "../../../js/account/SIgn-Up/signup-token-retriever.js";

import {
    BRANCH,
    GITHUB_ACCEPT_HEADER,
    GITHUB_API_BASE,
    GITHUB_API_VERSION
} from "../../../js/account/SIgn-Up/signup-config.js";


/* =============================================
   GITHUB CONFIGURATION
============================================= */

const FILE_PATH = "data/textedit/overrides.json";

const FILE_URL =
    `${GITHUB_API_BASE.replace(/\/+$/, "")}/contents/${FILE_PATH}`;

const REPOSITORY_ROOT = new URL("../../", import.meta.url);


/* =============================================
   SAVE STATE
============================================= */

let saveInProgress = false;

const pendingChanges = new Map();


/* =============================================
   PAGE IDENTIFIER
============================================= */

function getPageKey() {

    const currentURL = new URL(window.location.href);

    let path = currentURL.pathname;

    if (path.startsWith(REPOSITORY_ROOT.pathname)) {
        path = path.slice(REPOSITORY_ROOT.pathname.length);
    }

    path = decodeURIComponent(path);

    return path || "index.html";

}


/* =============================================
   BASE64
============================================= */

function encodeBase64(value) {

    const bytes = new TextEncoder().encode(value);

    let binary = "";

    for (const byte of bytes) {
        binary += String.fromCharCode(byte);
    }

    return btoa(binary);

}


function decodeBase64(value) {

    const binary = atob(value.replace(/\s/g, ""));

    const bytes = Uint8Array.from(
        binary,
        character => character.charCodeAt(0)
    );

    return new TextDecoder().decode(bytes);

}


/* =============================================
   REQUEST GITHUB TOKEN
============================================= */

async function getToken() {

    const result = await requestGitHubToken();

    const token =
        typeof result === "string"
            ? result
            : result?.token ||
              result?.accessToken ||
              result?.githubToken;

    if (!token) {
        throw new Error("GitHub token was not provided.");
    }

    return token;

}


/* =============================================
   GITHUB HEADERS
============================================= */

function getHeaders(token) {

    return {
        "Accept": GITHUB_ACCEPT_HEADER,
        "Authorization": `Bearer ${token}`,
        "X-GitHub-Api-Version": GITHUB_API_VERSION,
        "Content-Type": "application/json"
    };

}


/* =============================================
   READ EXISTING OVERRIDES
============================================= */

async function readExistingFile(token) {

    const response = await fetch(
        `${FILE_URL}?ref=${encodeURIComponent(BRANCH)}`,
        {
            method: "GET",
            headers: getHeaders(token)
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

        throw new Error(
            `GitHub read failed: ${response.status} ` +
            await response.text()
        );

    }

    const file = await response.json();

    const decoded = decodeBase64(file.content || "");

    const data = JSON.parse(decoded);

    if (!data.pages || typeof data.pages !== "object") {
        data.pages = {};
    }

    data.version = 1;

    return {
        sha: file.sha,
        data: data
    };

}


/* =============================================
   MERGE CHANGES
============================================= */

function mergeChanges(data, changes) {

    const pageKey = getPageKey();

    if (!data.pages[pageKey]) {
        data.pages[pageKey] = {};
    }

    for (const [selector, change] of changes) {

        data.pages[pageKey][selector] = change.newText;

    }

    return data;

}


/* =============================================
   SAVE TO GITHUB
============================================= */

async function saveToGitHub() {

    if (saveInProgress) {
        return;
    }

    if (pendingChanges.size === 0) {

        alert(
            "There are no confirmed text changes to save."
        );

        return;

    }

    saveInProgress = true;

    const changesBeingSaved = new Map(pendingChanges);

    window.dispatchEvent(
        new CustomEvent("textEditGitSaveStarted")
    );

    try {

        console.log("[GITHUB SAVE] Requesting GitHub token.");

        const token = await getToken();

        console.log("[GITHUB SAVE] Reading existing overrides.");

        const existing = await readExistingFile(token);

        const updatedData = mergeChanges(
            existing.data,
            changesBeingSaved
        );

        const content = encodeBase64(
            JSON.stringify(updatedData, null, 4)
        );

        const body = {
            message: "Update website text overrides",
            content: content,
            branch: BRANCH
        };

        if (existing.sha) {
            body.sha = existing.sha;
        }

        console.log("[GITHUB SAVE] Committing changes.");

        const response = await fetch(
            FILE_URL,
            {
                method: "PUT",
                headers: getHeaders(token),
                body: JSON.stringify(body)
            }
        );

        if (!response.ok) {

            throw new Error(
                `GitHub commit failed: ${response.status} ` +
                await response.text()
            );

        }

        const result = await response.json();

        // Only remove entries that were actually included
        // in this successful commit.
        for (const [selector, change] of changesBeingSaved) {

            if (pendingChanges.get(selector) === change) {
                pendingChanges.delete(selector);
            }

        }

        console.log(
            "[GITHUB SAVE] Commit successful:",
            result.commit?.sha
        );

        window.dispatchEvent(
            new CustomEvent("textEditGitSaveCompleted", {
                detail: {
                    path: FILE_PATH,
                    commit: result.commit?.sha || null
                }
            })
        );

        alert(
            "Successfully saved your text changes to GitHub!"
        );

    } catch (error) {

        console.error("[GITHUB SAVE] Error:", error);

        window.dispatchEvent(
            new CustomEvent("textEditGitSaveFailed", {
                detail: {
                    error: error.message
                }
            })
        );

        alert(
            "GitHub save failed.\n\n" +
            error.message
        );

    } finally {

        saveInProgress = false;

    }

}


/* =============================================
   RECEIVE CONFIRMED EDITS
============================================= */

function handleConfirmedEdit(event) {

    const detail = event.detail;

    if (!detail) {
        return;
    }

    const selector =
        detail.target ||
        detail.slot?.dataset?.textEditTarget;

    if (!selector) {

        console.error(
            "[GITHUB SAVE] Missing text selector.",
            detail
        );

        return;

    }

    const previous = pendingChanges.get(selector);

    pendingChanges.set(selector, {

        oldText: previous
            ? previous.oldText
            : detail.oldText,

        newText: detail.newText,

        slot: detail.slot

    });

    console.log(
        "[GITHUB SAVE] Pending change:",
        selector
    );

}


/* =============================================
   CANCEL ALL PENDING CHANGES
============================================= */

function handleCancelAll() {

    for (const change of pendingChanges.values()) {

        const slot = change.slot;

        if (!slot?.isConnected) {
            continue;
        }

        const textNode = slot.nextSibling;

        if (
            textNode &&
            textNode.nodeType === Node.TEXT_NODE
        ) {

            textNode.textContent = change.oldText;

        }

    }

    pendingChanges.clear();

    console.log("[GITHUB SAVE] All pending changes discarded.");

    window.dispatchEvent(
        new CustomEvent("textEditGitCancelCompleted")
    );

}


/* =============================================
   INITIALIZE
============================================= */

function initialize() {

    document.addEventListener(
        "textEditValueConfirmed",
        handleConfirmedEdit
    );

    window.addEventListener(
        "textEditGitSaveRequested",
        saveToGitHub
    );

    window.addEventListener(
        "textEditCancelAllRequested",
        handleCancelAll
    );

    console.log("[GITHUB SAVE] Controller initialized.");

    console.log(
        "[GITHUB SAVE] Destination:",
        FILE_PATH
    );

    console.log(
        "[GITHUB SAVE] Branch:",
        BRANCH
    );

}


if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initialize,
        { once: true }
    );

} else {

    initialize();

}
