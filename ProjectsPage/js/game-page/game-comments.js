"use strict";

import { requestGitHubToken } from "../../../MainPortfolioWebsitePage/js/account/SIgn-Up/signup-token-retriever.js";
import {
    BRANCH,
    GITHUB_ACCEPT_HEADER,
    GITHUB_API_BASE,
    GITHUB_API_VERSION
} from "../../../MainPortfolioWebsitePage/js/account/SIgn-Up/signup-config.js";

const STORAGE_KEY = "selectedProjectInformation";
const MAX_COMMENT_LENGTH = 2000;

function encodePath(path) {
    return path
        .split("/")
        .map(segment => encodeURIComponent(segment))
        .join("/");
}

function getProjectJSONPath(value) {
    if (typeof value !== "string" || !value.trim()) {
        throw new Error("The project JSON path is missing.");
    }

    let pathname = value.trim().replace(/\\/g, "/");

    try {
        pathname = new URL(pathname, document.baseURI).pathname;
    } catch {
        // Continue with the supplied path when it is not a URL.
    }

    const segments = pathname.split("/").filter(Boolean);
    const projectsIndex = segments
        .map(segment => segment.toLowerCase())
        .lastIndexOf("projects");

    if (projectsIndex < 0) {
        throw new Error(
            "The project JSON path is not inside the projects folder."
        );
    }

    return segments
        .slice(projectsIndex)
        .map(segment => {
            try {
                return decodeURIComponent(segment);
            } catch {
                return segment;
            }
        })
        .join("/");
}

function getProjectContext() {
    const serialized = window.localStorage.getItem(STORAGE_KEY);
    const record = serialized ? JSON.parse(serialized) : null;
    const project = record?.project;

    if (!project || typeof project !== "object") {
        throw new Error("Selected project information is unavailable.");
    }

    const query = new URLSearchParams(window.location.search);
    const requestedProjectID = (query.get("projectId") || "").trim();
    const projectID = String(
        project.projectId ||
        project.id ||
        record.projectMetadata?.id ||
        ""
    ).trim();

    if (!projectID || !/^[A-Za-z0-9._-]+$/.test(projectID)) {
        throw new Error("The project does not have a valid project ID.");
    }

    if (requestedProjectID && requestedProjectID !== projectID) {
        throw new Error("The selected project does not match this page.");
    }

    const storedPath = getProjectJSONPath(
        record.jsonFile?.path ||
        record.projectInformation?.jsonPath
    );
    const requestedPath = query.get("projectPath");

    if (
        requestedPath &&
        getProjectJSONPath(requestedPath) !== storedPath
    ) {
        throw new Error("The selected project path does not match this page.");
    }

    const pathSegments = storedPath.split("/");
    const projectFolderSegments = pathSegments.slice(1, -1);

    if (projectFolderSegments.length === 0) {
        throw new Error("The project folder could not be determined.");
    }

    return {
        project,
        projectID,
        title:
            project.projectTitle ||
            project.title ||
            project.name ||
            projectID,
        commentsPath: [
            "projects",
            ...projectFolderSegments,
            "comments",
            projectID
        ].join("/")
    };
}

function apiURL(path, query = "") {
    return (
        GITHUB_API_BASE +
        encodePath(path) +
        query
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

async function loadComments(commentsPath, projectID) {
    const comments = [];

    for (let pageNumber = 1; pageNumber <= 10; pageNumber++) {
        const response = await fetch(
            apiURL(
                commentsPath,
                `?ref=${encodeURIComponent(BRANCH)}&per_page=100&page=${pageNumber}`
            ),
            {
                headers: {
                    Accept: GITHUB_ACCEPT_HEADER,
                    "X-GitHub-Api-Version": GITHUB_API_VERSION
                },
                cache: "no-store"
            }
        );

        if (response.status === 404 && pageNumber === 1) {
            return comments;
        }

        if (!response.ok) {
            throw new Error(await getErrorMessage(response));
        }

        const entries = await response.json();

        if (!Array.isArray(entries)) {
            throw new Error("GitHub returned an invalid comments folder.");
        }

        const commentFiles = entries.filter(entry =>
            entry?.type === "file" &&
            typeof entry.name === "string" &&
            entry.name.toLowerCase().endsWith(".json") &&
            typeof entry.download_url === "string"
        );

        const loadedComments = await Promise.all(
            commentFiles.map(async file => {
                const fileResponse = await fetch(file.download_url, {
                    cache: "no-cache"
                });

                if (!fileResponse.ok) {
                    throw new Error(
                        `Could not read comment "${file.name}" (HTTP ${fileResponse.status}).`
                    );
                }

                const comment = await fileResponse.json();

                if (
                    comment?.projectId !== projectID ||
                    typeof comment?.text !== "string" ||
                    typeof comment?.author !== "string"
                ) {
                    throw new Error(
                        `Comment "${file.name}" has an invalid format.`
                    );
                }

                return comment;
            })
        );

        comments.push(...loadedComments);

        if (entries.length < 100) {
            break;
        }
    }

    return comments.sort(
        (left, right) =>
            new Date(right.createdAt).getTime() -
            new Date(left.createdAt).getTime()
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

function createCommentID() {
    if (window.crypto?.randomUUID) {
        return window.crypto.randomUUID();
    }

    return (
        Date.now().toString(36) +
        "-" +
        Math.random().toString(36).slice(2)
    );
}

function renderComments(comments, list) {
    list.replaceChildren();

    if (comments.length === 0) {
        const emptyMessage = document.createElement("p");
        emptyMessage.className = "project-comments-empty";
        emptyMessage.textContent = "No comments yet.";
        list.appendChild(emptyMessage);
        return;
    }

    comments.forEach(comment => {
        const article = document.createElement("article");
        article.className = "project-comment";

        const header = document.createElement("div");
        header.className = "project-comment-header";

        const author = document.createElement("strong");
        author.textContent = comment.author;
        header.appendChild(author);

        if (comment.createdAt) {
            const date = document.createElement("time");
            date.dateTime = comment.createdAt;

            const parsedDate = new Date(comment.createdAt);
            date.textContent = Number.isNaN(parsedDate.getTime())
                ? comment.createdAt
                : parsedDate.toLocaleString();

            header.appendChild(date);
        }

        const body = document.createElement("p");
        body.textContent = comment.text;

        article.append(header, body);
        list.appendChild(article);
    });
}

function createCommentInterface(section, projectContext) {
    const container = document.createElement("div");
    container.className = "project-comments";

    const accountMessage = document.createElement("p");
    accountMessage.className = "project-comments-account";
    accountMessage.setAttribute("aria-live", "polite");

    const signInButton = document.createElement("button");
    signInButton.type = "button";
    signInButton.className = "project-comments-sign-in";
    signInButton.textContent = "Sign in to comment";
    signInButton.addEventListener("click", () => {
        document.getElementById("accountButton")?.click();
    });

    const form = document.createElement("form");
    form.className = "project-comments-form";

    const label = document.createElement("label");
    label.htmlFor = "projectCommentText";
    label.textContent = "Your comment";

    const textarea = document.createElement("textarea");
    textarea.id = "projectCommentText";
    textarea.name = "comment";
    textarea.maxLength = MAX_COMMENT_LENGTH;
    textarea.required = true;
    textarea.rows = 4;
    textarea.placeholder = "Share your thoughts about this project.";

    const submitButton = document.createElement("button");
    submitButton.type = "submit";
    submitButton.textContent = "Post comment";

    const status = document.createElement("p");
    status.className = "project-comments-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    const listHeading = document.createElement("h3");
    listHeading.textContent = "Comments";

    const list = document.createElement("div");
    list.className = "project-comments-list";
    list.setAttribute("aria-live", "polite");

    form.append(label, textarea, submitButton);
    container.append(
        accountMessage,
        signInButton,
        form,
        status,
        listHeading,
        list
    );
    section.appendChild(container);

    let saving = false;
    let comments = [];

    function updateAccountState() {
        const account = window.AccountStatus;
        const username = String(account?.username || "").trim();
        const signedIn =
            account?.isSignedIn === true &&
            username.length > 0;

        accountMessage.textContent = signedIn
            ? `Signed in as ${username}.`
            : "Sign in to post a comment.";

        signInButton.hidden = signedIn;
        form.hidden = !signedIn;
        textarea.disabled = !signedIn || saving;
        submitButton.disabled = !signedIn || saving;
    }

    window.addEventListener(
        "accountStatusChanged",
        updateAccountState
    );
    updateAccountState();

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const account = window.AccountStatus;
        const username = String(account?.username || "").trim();
        const text = textarea.value.trim();

        if (
            account?.isSignedIn !== true ||
            !username
        ) {
            updateAccountState();
            return;
        }

        if (!text) {
            status.textContent = "Enter a comment before posting.";
            return;
        }

        if (text.length > MAX_COMMENT_LENGTH) {
            status.textContent =
                `Comments must be ${MAX_COMMENT_LENGTH} characters or fewer.`;
            return;
        }

        saving = true;
        status.textContent = "Saving comment to GitHub...";
        updateAccountState();

        try {
            const token = await requestGitHubToken();
            const comment = {
                projectId: projectContext.projectID,
                commentId: createCommentID(),
                author: username,
                text,
                createdAt: new Date().toISOString()
            };
            const path =
                `${projectContext.commentsPath}/${comment.commentId}.json`;
            const response = await fetch(apiURL(path), {
                method: "PUT",
                headers: {
                    Accept: GITHUB_ACCEPT_HEADER,
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    "X-GitHub-Api-Version": GITHUB_API_VERSION
                },
                body: JSON.stringify({
                    message:
                        `Add comment to ${projectContext.title}`,
                    content: encodeBase64(
                        JSON.stringify(comment, null, 2)
                    ),
                    branch: BRANCH
                })
            });

            if (!response.ok) {
                throw new Error(await getErrorMessage(response));
            }

            comments = [comment, ...comments];
            renderComments(comments, list);
            textarea.value = "";
            status.textContent = "Comment saved to GitHub.";
        } catch (error) {
            status.textContent =
                `Could not save comment: ${error.message}`;
            console.error("[Project Comments] Save failed:", error);
        } finally {
            saving = false;
            updateAccountState();
        }
    });

    return {
        list,
        setComments(value) {
            comments = value;
            renderComments(comments, list);
        },
        status
    };
}

async function initialize() {
    if (window.ProjectIDLoadPromise) {
        await window.ProjectIDLoadPromise;
    }

    const section = document.querySelector("#comments");

    if (!section || section.dataset.commentsLoaded === "true") {
        return false;
    }

    const projectContext = getProjectContext();
    const commentInterface =
        createCommentInterface(section, projectContext);

    section.dataset.commentsLoaded = "true";
    commentInterface.status.textContent = "Loading comments...";

    try {
        const comments = await loadComments(
            projectContext.commentsPath,
            projectContext.projectID
        );

        commentInterface.setComments(comments);
        commentInterface.status.textContent = "";
    } catch (error) {
        commentInterface.status.textContent =
            `Could not load comments: ${error.message}`;
        console.error("[Project Comments] Load failed:", error);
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
        const section = document.querySelector("#comments");

        if (!section || initializationStarted) {
            return;
        }

        initializationStarted = true;

        initialize().catch(error => {
            let status = section.querySelector(
                ".project-comments-status"
            );

            if (!status) {
                status = document.createElement("p");
                status.className = "project-comments-status";
                status.setAttribute("role", "status");
                section.appendChild(status);
            }

            status.textContent =
                `Comments could not be initialized: ${error.message}`;
            console.error(
                "[Project Comments] Initialization failed:",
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
