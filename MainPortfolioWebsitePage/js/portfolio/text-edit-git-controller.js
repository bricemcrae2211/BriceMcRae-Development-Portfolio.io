
"use strict";

import {
    requestGitHubToken
} from "../../../js/account/SIgn-Up/signup-token-retriever.js";

import {
    BRANCH,
    GITHUB_ACCEPT_HEADER,
    GITHUB_API_VERSION
} from "../../../js/account/SIgn-Up/signup-config.js";


/* =====================================================
   GITHUB CONFIGURATION
===================================================== */

const API_BASE =
    "https://api.github.com/repos/bricemcrae2211/BriceMcRae-Development-Portfolio.io";

const TEXTEDIT_ROOT =
    "ENCdata/textedit";

const GIT_REF_URL =
    `${API_BASE}/git/ref`;

const GIT_REFS_URL =
    `${API_BASE}/git/refs`;

const GIT_COMMITS_URL =
    `${API_BASE}/git/commits`;

const GIT_TREES_URL =
    `${API_BASE}/git/trees`;

const GIT_BLOBS_URL =
    `${API_BASE}/git/blobs`;

const DEBUG_ENABLED = true;

const STORAGE_KEY = "portfolioAccountStatus";


/* =====================================================
   SAVE STATE
===================================================== */

let saveInProgress = false;

let currentSaveStage = "Idle";

const pendingChanges = new Map();


/* =====================================================
   PAGE PATH AND DESTINATION
===================================================== */

/*
    The page URL determines the GitHub destination.

    Examples:

    ProjectsPage/Htmls/game-page/game-page.html

    MainPortfolioWebsitePage/Htmls/portfolio/portfolio.html

    MyAccountPage/Myaccount.html

    The projectId and projectPath query parameters
    are intentionally ignored.
*/

function getPageKey() {

    const currentURL =
        new URL(window.location.href);

    let pathname = currentURL.pathname;

    pathname = decodeURIComponent(pathname);

    const segments = pathname
        .split("/")
        .filter(Boolean);

    /*
        Remove a local project-root folder name
        if it appears in the URL.
    */

    const rootFolderNames = [
        "BriceMcRae-Development-Portfolio",
        "BriceMcRae-Development-Portfolio.io"
    ];

    let rootIndex = -1;

    for (const rootName of rootFolderNames) {

        const index = segments.indexOf(rootName);

        if (index !== -1) {

            rootIndex = index;

            break;

        }

    }

    let pageSegments =
        rootIndex !== -1
            ? segments.slice(rootIndex + 1)
            : segments;

    /*
        Prevent invalid or unsafe paths.
    */

    pageSegments = pageSegments.filter(segment => {

        return (
            segment !== "." &&
            segment !== ".." &&
            segment.length > 0
        );

    });

    if (pageSegments.length === 0) {

        return "index.html";

    }

    return pageSegments.join("/");

}


/* =====================================================
   GET PAGE-SPECIFIC GITHUB FILE PATH
===================================================== */

function getDestinationPath() {

    const pageKey = getPageKey();

    return (
        `${TEXTEDIT_ROOT}/${pageKey}/overrides.json`
    );

}


/* =====================================================
   DEBUG REPORT
===================================================== */

function createDebugReport(error, stage) {

    return JSON.stringify({

        title: "GITHUB TEXT SAVE DEBUG REPORT",

        timestamp: new Date().toISOString(),

        repository: API_BASE,

        branch: BRANCH,

        repositoryRoot:
            "BriceMcRae-Development-Portfolio",

        destination: getDestinationPath(),

        page: getPageKey(),

        currentURL: window.location.href,

        stage,

        pendingChanges: pendingChanges.size,

        error: {

            name: error?.name || "Error",

            message: error?.message || String(error),

            stack:
                error?.stack ||
                "No stack trace available."

        }

    }, null, 4);

}


/* =====================================================
   COPY DEBUG REPORT
===================================================== */

async function copyDebugReport(text, button) {

    try {

        if (navigator.clipboard?.writeText) {

            await navigator.clipboard.writeText(text);

            button.textContent = "Copied!";

            return;

        }

        throw new Error("Clipboard API unavailable.");

    } catch (error) {

        const textarea =
            document.createElement("textarea");

        textarea.value = text;

        textarea.readOnly = true;

        textarea.style.cssText = `
            position: fixed;
            left: 0;
            top: 0;
            width: 100%;
            height: 100px;
            opacity: 1;
            z-index: 999999;
        `;

        document.body.appendChild(textarea);

        textarea.focus();

        textarea.select();

        textarea.setSelectionRange(
            0,
            textarea.value.length
        );

        let copied = false;

        try {

            copied = document.execCommand("copy");

        } catch (copyError) {

            copied = false;

        }

        textarea.remove();

        button.textContent = copied
            ? "Copied!"
            : "Select the report and press Ctrl+C";

    }

}


/* =====================================================
   DEBUG POPUP
===================================================== */

function showDebugPopup(report) {

    if (!DEBUG_ENABLED) {

        console.error(report);

        return;

    }

    const existingPopup =
        document.getElementById("githubSaveDebugPopup");

    if (existingPopup) {

        existingPopup.remove();

    }

    const overlay =
        document.createElement("div");

    overlay.id = "githubSaveDebugPopup";

    overlay.style.cssText = `
        position: fixed;
        inset: 0;
        z-index: 999999;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        background: rgba(0, 0, 0, 0.85);
        font-family: Arial, sans-serif;
    `;

    const panel =
        document.createElement("div");

    panel.style.cssText = `
        width: min(900px, 100%);
        max-height: 90vh;
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 20px;
        overflow: hidden;
        background: #171717;
        color: white;
        border: 1px solid #555;
        border-radius: 10px;
        box-sizing: border-box;
    `;

    const heading =
        document.createElement("h2");

    heading.textContent =
        "GitHub Save Debug Report";

    heading.style.cssText = `
        margin: 0;
        color: #ff7777;
        font-size: 21px;
    `;

    const description =
        document.createElement("p");

    description.textContent =
        "The GitHub save failed. Copy this complete report to inspect the error.";

    description.style.cssText = `
        margin: 0;
        color: #cccccc;
        font-size: 13px;
    `;

    const textarea =
        document.createElement("textarea");

    textarea.value = report;

    textarea.readOnly = true;

    textarea.setAttribute(
        "aria-label",
        "Copyable GitHub save debug report"
    );

    textarea.spellcheck = false;

    textarea.style.cssText = `
        width: 100%;
        min-height: 300px;
        flex: 1;
        resize: vertical;
        box-sizing: border-box;
        padding: 12px;
        color: #e8e8e8;
        background: #080808;
        border: 1px solid #555;
        border-radius: 5px;
        font-family: Consolas, monospace;
        font-size: 12px;
        line-height: 1.5;
        white-space: pre;
        overflow: auto;
        user-select: text;
    `;

    const controls =
        document.createElement("div");

    controls.style.cssText = `
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        justify-content: flex-end;
    `;

    const copyButton =
        document.createElement("button");

    copyButton.type = "button";

    copyButton.textContent =
        "Copy Debug Report";

    copyButton.style.cssText = `
        padding: 11px 18px;
        background: #2678db;
        color: white;
        border: none;
        border-radius: 5px;
        cursor: pointer;
        font-weight: bold;
    `;

    copyButton.addEventListener("click", () => {

        copyDebugReport(
            report,
            copyButton
        );

    });

    const selectButton =
        document.createElement("button");

    selectButton.type = "button";

    selectButton.textContent = "Select All";

    selectButton.style.cssText = `
        padding: 11px 18px;
        background: #444;
        color: white;
        border: none;
        border-radius: 5px;
        cursor: pointer;
    `;

    selectButton.addEventListener("click", () => {

        textarea.focus();

        textarea.select();

    });

    const closeButton =
        document.createElement("button");

    closeButton.type = "button";

    closeButton.textContent = "Close";

    closeButton.style.cssText = `
        padding: 11px 18px;
        background: #a83232;
        color: white;
        border: none;
        border-radius: 5px;
        cursor: pointer;
    `;

    closeButton.addEventListener("click", () => {

        overlay.remove();

    });

    controls.append(
        selectButton,
        copyButton,
        closeButton
    );

    panel.append(
        heading,
        description,
        textarea,
        controls
    );

    overlay.appendChild(panel);

    document.body.appendChild(overlay);

    console.error(
        "[GITHUB SAVE DEBUG]",
        report
    );

}


/* =====================================================
   DEBUG STAGE
===================================================== */

function setSaveStage(stage) {

    currentSaveStage = stage;

    console.log(
        "[GITHUB SAVE] Stage:",
        stage
    );

}


/* =====================================================
   BASE64 DECODING
===================================================== */

function decodeBase64(value) {

    const binary = atob(
        value.replace(/\s/g, "")
    );

    const bytes = Uint8Array.from(
        binary,
        character => character.charCodeAt(0)
    );

    return new TextDecoder().decode(bytes);

}


/* =====================================================
   REQUEST GITHUB TOKEN
===================================================== */

async function getToken() {

    const result =
        await requestGitHubToken();

    const token =
        typeof result === "string"
            ? result
            : result?.token ||
              result?.accessToken ||
              result?.githubToken;

    if (!token) {

        throw new Error(
            "GitHub token was not provided."
        );

    }

    return token;

}


/* =====================================================
   GITHUB HEADERS
===================================================== */

function getHeaders(token) {

    return {

        "Accept": GITHUB_ACCEPT_HEADER,

        "Authorization": `Bearer ${token}`,

        "X-GitHub-Api-Version":
            GITHUB_API_VERSION,

        "Content-Type": "application/json"

    };

}


/* =====================================================
   GITHUB REQUEST
===================================================== */

async function githubRequest(
    token,
    url,
    method = "GET",
    body = null
) {

    const options = {

        method,

        headers: getHeaders(token),

        cache: "no-store"

    };

    if (body !== null) {

        options.body =
            JSON.stringify(body);

    }

    let response;

    try {

        response = await fetch(
            url,
            options
        );

    } catch (error) {

        throw new Error(
            `Network request failed.\n` +
            `Method: ${method}\n` +
            `URL: ${url}\n` +
            `Reason: ${error.message}`
        );

    }

    const responseText =
        await response.text();

    if (!response.ok) {

        throw new Error(
            `GitHub API request failed.\n\n` +
            `Method: ${method}\n` +
            `URL: ${url}\n` +
            `Status: ${response.status}\n\n` +
            `Response:\n${responseText}`
        );

    }

    if (!responseText) {

        return {};

    }

    try {

        return JSON.parse(responseText);

    } catch (error) {

        throw new Error(
            "GitHub returned an invalid JSON response.\n" +
            responseText
        );

    }

}


/* =====================================================
   BRANCH REFERENCE URL
===================================================== */

function getBranchReferenceURL() {

    const encodedBranch = BRANCH
        .split("/")
        .map(encodeURIComponent)
        .join("/");

    return (
        `${GIT_REF_URL}/heads/${encodedBranch}`
    );

}


/* =====================================================
   UPDATE BRANCH REFERENCE URL
===================================================== */

function getBranchUpdateURL() {

    const encodedBranch = BRANCH
        .split("/")
        .map(encodeURIComponent)
        .join("/");

    return (
        `${GIT_REFS_URL}/heads/${encodedBranch}`
    );

}


/* =====================================================
   GET CURRENT BRANCH
===================================================== */

async function getCurrentBranch(token) {

    setSaveStage("Reading GitHub branch");

    const reference = await githubRequest(
        token,
        getBranchReferenceURL()
    );

    const commitSHA =
        reference.object?.sha;

    if (!commitSHA) {

        throw new Error(
            "Could not retrieve the current branch commit SHA."
        );

    }

    return {

        reference,

        commitSHA

    };

}


/* =====================================================
   GET CURRENT COMMIT
===================================================== */

async function getCurrentCommit(
    token,
    commitSHA
) {

    setSaveStage("Reading current commit");

    return githubRequest(
        token,
        `${GIT_COMMITS_URL}/${commitSHA}`
    );

}


/* =====================================================
   GET REPOSITORY TREE
===================================================== */

async function getRepositoryTree(
    token,
    treeSHA
) {

    setSaveStage("Reading repository tree");

    const tree = await githubRequest(
        token,
        `${GIT_TREES_URL}/${treeSHA}?recursive=1`
    );

    if (tree.truncated) {

        throw new Error(
            "GitHub returned an incomplete repository tree. " +
            "Saving was stopped to protect existing files."
        );

    }

    return tree;

}


/* =====================================================
   FIND EXISTING PAGE-SPECIFIC JSON FILE
===================================================== */

function findExistingFile(tree) {

    const destination =
        getDestinationPath();

    console.log(
        "[GITHUB SAVE] Looking for existing file:",
        destination
    );

    return tree.tree.find(
        item =>
            item.path === destination &&
            item.type === "blob"
    ) || null;

}


/* =====================================================
   READ EXISTING PAGE-SPECIFIC JSON BLOB
===================================================== */

async function readExistingFile(
    token,
    existingFile
) {

    setSaveStage("Reading page-specific overrides.json");

    if (!existingFile) {

        console.log(
            "[GITHUB SAVE] Page-specific JSON does not exist. Creating it."
        );

        return {

            data: {

                version: 1,

                pages: {}

            }

        };

    }

    const blob = await githubRequest(
        token,
        `${GIT_BLOBS_URL}/${existingFile.sha}`
    );

    if (blob.encoding !== "base64") {

        throw new Error(
            "Unexpected GitHub blob encoding."
        );

    }

    const decoded = decodeBase64(
        blob.content || ""
    );

    let data;

    try {

        data = JSON.parse(decoded);

    } catch (error) {

        throw new Error(
            "Existing page-specific overrides.json contains invalid JSON. " +
            "The original file was not overwritten.\n\n" +
            error.message
        );

    }

    if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data)
    ) {

        throw new Error(
            "Existing overrides.json does not contain a valid JSON object."
        );

    }

    if (
        !data.pages ||
        typeof data.pages !== "object" ||
        Array.isArray(data.pages)
    ) {

        throw new Error(
            "Existing overrides.json has an invalid pages object. " +
            "The original file was not overwritten."
        );

    }

    data.version = 1;

    return {

        data

    };

}


/* =====================================================
   MERGE CHANGES
===================================================== */

function mergeChanges(data, changes) {

    const pageKey = getPageKey();

    if (!data.pages[pageKey]) {

        data.pages[pageKey] = {};

    }

    for (const [selector, change] of changes) {

        data.pages[pageKey][selector] =
            change.newText;

    }

    return data;

}


/* =====================================================
   CREATE GITHUB BLOB
===================================================== */

async function createBlob(
    token,
    jsonContent
) {

    setSaveStage("Creating page-specific JSON blob");

    const blob = await githubRequest(
        token,
        GIT_BLOBS_URL,
        "POST",
        {

            content: jsonContent,

            encoding: "utf-8"

        }
    );

    if (!blob.sha) {

        throw new Error(
            "GitHub did not return the new blob SHA."
        );

    }

    return blob.sha;

}


/* =====================================================
   CREATE GITHUB TREE
===================================================== */

async function createRepositoryTree(
    token,
    baseTreeSHA,
    blobSHA
) {

    setSaveStage("Creating page-specific repository folders");

    const destination =
        getDestinationPath();

    console.log(
        "[GITHUB SAVE] Repository:",
        API_BASE
    );

    console.log(
        "[GITHUB SAVE] Destination:",
        destination
    );

    const tree = await githubRequest(
        token,
        GIT_TREES_URL,
        "POST",
        {

            base_tree: baseTreeSHA,

            tree: [

                {

                    path: destination,

                    mode: "100644",

                    type: "blob",

                    sha: blobSHA

                }

            ]

        }
    );

    if (!tree.sha) {

        throw new Error(
            "GitHub did not return the new tree SHA."
        );

    }

    return tree.sha;

}


/* =====================================================
   CREATE GITHUB COMMIT
===================================================== */

async function createCommit(
    token,
    treeSHA,
    parentSHA
) {

    setSaveStage("Creating GitHub commit");

    const commit = await githubRequest(
        token,
        GIT_COMMITS_URL,
        "POST",
        {

            message:
                `Update text overrides for ${getPageKey()}`,

            tree: treeSHA,

            parents: [

                parentSHA

            ]

        }
    );

    if (!commit.sha) {

        throw new Error(
            "GitHub did not return the new commit SHA."
        );

    }

    return commit;

}


/* =====================================================
   UPDATE BRANCH REFERENCE
===================================================== */

async function updateBranchReference(
    token,
    commitSHA
) {

    setSaveStage("Updating GitHub branch");

    return githubRequest(
        token,
        getBranchUpdateURL(),
        "PATCH",
        {

            sha: commitSHA,

            force: false

        }
    );

}


/* =====================================================
   SAVE TO GITHUB
===================================================== */

async function saveToGitHub() {

    if (saveInProgress) {

        alert(
            "[GITHUB SAVE BLOCKED]\n\n" +
            "A save operation is already running."
        );

        return;

    }

    if (pendingChanges.size === 0) {

        alert(
            "[GITHUB SAVE BLOCKED]\n\n" +
            "There are no confirmed text changes to save."
        );

        return;

    }

    saveInProgress = true;

    const changesBeingSaved =
        new Map(pendingChanges);

    const pageKey =
        getPageKey();

    const destination =
        getDestinationPath();

    window.dispatchEvent(
        new CustomEvent(
            "textEditGitSaveStarted"
        )
    );

    try {

        /* =============================================
           REQUEST TOKEN
        ============================================= */

        setSaveStage("Requesting GitHub token");

        const token = await getToken();


        /* =============================================
           READ BRANCH
        ============================================= */

        const currentBranch =
            await getCurrentBranch(token);

        const parentSHA =
            currentBranch.commitSHA;


        /* =============================================
           READ COMMIT
        ============================================= */

        const currentCommit =
            await getCurrentCommit(
                token,
                parentSHA
            );

        const baseTreeSHA =
            currentCommit.tree?.sha;

        if (!baseTreeSHA) {

            throw new Error(
                "Could not retrieve the repository base tree SHA."
            );

        }


        /* =============================================
           READ REPOSITORY TREE
        ============================================= */

        const repositoryTree =
            await getRepositoryTree(
                token,
                baseTreeSHA
            );


        /* =============================================
           FIND PAGE-SPECIFIC JSON
        ============================================= */

        const existingFile =
            findExistingFile(repositoryTree);


        /* =============================================
           READ EXISTING PAGE JSON
        ============================================= */

        const existing =
            await readExistingFile(
                token,
                existingFile
            );


        /* =============================================
           MERGE CHANGES
        ============================================= */

        setSaveStage("Merging page text changes");

        const updatedData =
            mergeChanges(
                existing.data,
                changesBeingSaved
            );


        /* =============================================
           SERIALIZE JSON
        ============================================= */

        setSaveStage("Preparing page-specific JSON");

        const jsonContent =
            JSON.stringify(
                updatedData,
                null,
                4
            );


        /* =============================================
           CREATE BLOB
        ============================================= */

        const blobSHA =
            await createBlob(
                token,
                jsonContent
            );


        /* =============================================
           CREATE TREE
        ============================================= */

        const treeSHA =
            await createRepositoryTree(
                token,
                baseTreeSHA,
                blobSHA
            );


        /* =============================================
           CREATE COMMIT
        ============================================= */

        const commit =
            await createCommit(
                token,
                treeSHA,
                parentSHA
            );


        /* =============================================
           UPDATE BRANCH
        ============================================= */

        await updateBranchReference(
            token,
            commit.sha
        );


        /* =============================================
           CLEAR SUCCESSFULLY SAVED CHANGES
        ============================================= */

        for (
            const [selector, change]
            of changesBeingSaved
        ) {

            if (
                pendingChanges.get(selector) === change
            ) {

                pendingChanges.delete(selector);

            }

        }


        /* =============================================
           SUCCESS
        ============================================= */

        setSaveStage(
            "Save completed successfully"
        );

        console.log(
            "[GITHUB SAVE] Successful commit:",
            commit.sha
        );

        const successDetail = {

            path: destination,

            commit: commit.sha,

            page: pageKey,

            changesSaved:
                changesBeingSaved.size

        };

        window.dispatchEvent(
            new CustomEvent(
                "textEditGitSaveCompleted",
                {

                    detail: successDetail

                }
            )
        );

        alert(

            "[GITHUB SAVE SUCCESSFUL]\n\n" +

            "Repository:\n" +
            "BriceMcRae-Development-Portfolio.io\n\n" +

            "Repository root:\n" +
            "BriceMcRae-Development-Portfolio\n\n" +

            "Destination:\n" +
            destination + "\n\n" +

            "Branch:\n" +
            BRANCH + "\n\n" +

            "Page:\n" +
            pageKey + "\n\n" +

            "Changes saved:\n" +
            changesBeingSaved.size + "\n\n" +

            "Commit:\n" +
            commit.sha

        );

    } catch (error) {

        console.error(
            "[GITHUB SAVE] Save failed:",
            error
        );

        const report =
            createDebugReport(
                error,
                currentSaveStage
            );

        window.dispatchEvent(
            new CustomEvent(
                "textEditGitSaveFailed",
                {

                    detail: {

                        error: error.message,

                        stage: currentSaveStage,

                        report

                    }

                }
            )
        );

        showDebugPopup(report);

    } finally {

        saveInProgress = false;

    }

}


/* =====================================================
   RECEIVE CONFIRMED EDITS
===================================================== */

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

    const previous =
        pendingChanges.get(selector);

    pendingChanges.set(
        selector,
        {

            oldText: previous
                ? previous.oldText
                : detail.oldText,

            newText: detail.newText,

            slot: detail.slot

        }
    );

    console.log(
        "[GITHUB SAVE] Pending change:",
        selector,
        detail.newText
    );

}


/* =====================================================
   CANCEL ALL PENDING CHANGES
===================================================== */

function handleCancelAll() {

    if (saveInProgress) {

        alert(
            "A GitHub save is currently running. " +
            "Wait for it to finish before cancelling."
        );

        return;

    }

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

            textNode.textContent =
                change.oldText;

        }

    }

    pendingChanges.clear();

    console.log(
        "[GITHUB SAVE] All pending changes discarded."
    );

    window.dispatchEvent(
        new CustomEvent(
            "textEditGitCancelCompleted"
        )
    );

}


/* =====================================================
   INITIALIZE
===================================================== */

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

    console.log(
        "[GITHUB SAVE] Controller initialized."
    );

    console.log(
        "[GITHUB SAVE] Repository:",
        API_BASE
    );

    console.log(
        "[GITHUB SAVE] Page:",
        getPageKey()
    );

    console.log(
        "[GITHUB SAVE] Destination:",
        getDestinationPath()
    );

    console.log(
        "[GITHUB SAVE] Branch:",
        BRANCH
    );

    console.log(
        "[GITHUB SAVE] Debug popup:",
        DEBUG_ENABLED
    );

}


/* =====================================================
   START
===================================================== */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initialize,
        { once: true }
    );

} else {

    initialize();

}
