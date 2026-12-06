"use strict";

import { requestGitHubToken } from "../../../js/account/SIgn-Up/signup-token-retriever.js";
import {
    BRANCH,
    GITHUB_ACCEPT_HEADER,
    GITHUB_API_BASE,
    GITHUB_API_VERSION
} from "../../../js/account/SIgn-Up/signup-config.js";
import { getProjectContext } from "./game-project-context.js";

const RATING_SCALE = 5;

function encodePath(path) {
    return path
        .split("/")
        .map(segment => encodeURIComponent(segment))
        .join("/");
}

function apiURL(path, query = "") {
    return GITHUB_API_BASE + encodePath(path) + query;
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
        // Fall back to the HTTP status when GitHub has no JSON error body.
    }

    return result.message ||
        `GitHub request failed (HTTP ${response.status}).`;
}

async function loadRatingFile(file, projectID) {
    const response = await fetch(file.download_url, {
        cache: "no-cache"
    });

    if (!response.ok) {
        throw new Error(
            `Could not read rating "${file.name}" (HTTP ${response.status}).`
        );
    }

    const rating = await response.json();
    const accountId = String(rating?.accountId || "").trim().toLowerCase();
    const score = Number(rating?.rating);

    if (
        rating?.projectId !== projectID ||
        !accountId ||
        !Number.isInteger(score) ||
        score < 1 ||
        score > RATING_SCALE
    ) {
        throw new Error(
            `Rating "${file.name}" has an invalid format.`
        );
    }

    return {
        projectId: projectID,
        accountId,
        username: String(rating.username || accountId),
        rating: score,
        updatedAt: String(rating.updatedAt || ""),
        sha: file.sha
    };
}

async function loadRatings(ratingsPath, projectID) {
    const response = await fetch(
        apiURL(
            ratingsPath,
            `?ref=${encodeURIComponent(BRANCH)}`
        ),
        {
            headers: getHeaders(),
            cache: "no-store"
        }
    );

    if (response.status === 404) {
        return [];
    }

    if (!response.ok) {
        throw new Error(await getErrorMessage(response));
    }

    const entries = await response.json();

    if (!Array.isArray(entries)) {
        throw new Error("GitHub returned an invalid ratings folder.");
    }

    const ratingFiles = entries.filter(entry =>
        entry?.type === "file" &&
        typeof entry.name === "string" &&
        entry.name.toLowerCase().endsWith(".json") &&
        typeof entry.download_url === "string" &&
        typeof entry.sha === "string"
    );

    const ratings = await Promise.all(
        ratingFiles.map(file => loadRatingFile(file, projectID))
    );

    return Array.from(
        new Map(ratings.map(rating => [rating.accountId, rating])).values()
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

function getAccountId(username) {
    return String(username || "").trim().toLowerCase();
}

function createInterface(section, projectContext) {
    const container = document.createElement("div");
    container.className = "project-ratings";

    const summary = document.createElement("div");
    summary.className = "game-rating";

    const stars = document.createElement("span");
    stars.className = "rating-stars";
    stars.setAttribute("aria-hidden", "true");

    const summaryText = document.createElement("div");
    summaryText.className = "rating-summary";

    const average = document.createElement("strong");
    average.className = "average-rating";

    const count = document.createElement("span");
    count.className = "rating-count";

    summaryText.append(average, count);
    summary.append(stars, summaryText);

    const accountStatus = document.createElement("p");
    accountStatus.className = "project-rating-account";
    accountStatus.setAttribute("aria-live", "polite");

    const rateButton = document.createElement("button");
    rateButton.type = "button";
    rateButton.className = "project-rating-button";

    const status = document.createElement("p");
    status.className = "project-rating-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    const dialog = document.createElement("dialog");
    dialog.className = "project-rating-dialog";
    dialog.setAttribute("aria-labelledby", "projectRatingDialogTitle");

    const dialogForm = document.createElement("form");
    dialogForm.className = "project-rating-dialog-form";

    const dialogHeader = document.createElement("div");
    dialogHeader.className = "project-rating-dialog-header";

    const dialogTitle = document.createElement("h3");
    dialogTitle.id = "projectRatingDialogTitle";
    dialogTitle.textContent = "Rate this project";

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "project-rating-close";
    closeButton.setAttribute("aria-label", "Close rating dialog");
    closeButton.textContent = "×";
    closeButton.addEventListener("click", () => dialog.close());

    dialogHeader.append(dialogTitle, closeButton);

    const fieldset = document.createElement("fieldset");
    fieldset.className = "project-rating-fieldset";

    const legend = document.createElement("legend");
    legend.textContent = "Choose a rating from 1 to 5 stars";

    const options = document.createElement("div");
    options.className = "project-rating-options";

    for (let score = 1; score <= RATING_SCALE; score++) {
        const label = document.createElement("label");
        label.className = "project-rating-option";

        const input = document.createElement("input");
        input.type = "radio";
        input.name = "rating";
        input.value = String(score);
        input.required = true;

        const starLabel = document.createElement("span");
        starLabel.textContent = `${"★".repeat(score)} (${score})`;

        label.append(input, starLabel);
        options.appendChild(label);
    }

    fieldset.append(legend, options);

    const dialogStatus = document.createElement("p");
    dialogStatus.className = "project-rating-dialog-status";
    dialogStatus.setAttribute("role", "status");
    dialogStatus.setAttribute("aria-live", "polite");

    const submitButton = document.createElement("button");
    submitButton.type = "submit";
    submitButton.className = "project-rating-submit";
    submitButton.textContent = "Save rating";

    dialogForm.append(
        dialogHeader,
        fieldset,
        dialogStatus,
        submitButton
    );
    dialog.appendChild(dialogForm);

    container.append(summary, accountStatus, rateButton, status, dialog);
    section.appendChild(container);

    let ratings = [];
    let saving = false;

    function getCurrentRating() {
        const accountId = getAccountId(window.AccountStatus?.username);
        return ratings.find(rating => rating.accountId === accountId) || null;
    }

    function renderSummary() {
        if (ratings.length === 0) {
            stars.textContent = "☆☆☆☆☆";
            stars.setAttribute("aria-label", "No ratings yet");
            average.textContent = "No ratings yet";
            count.textContent = "";
        } else {
            const total = ratings.reduce(
                (sum, rating) => sum + rating.rating,
                0
            );
            const currentAverage = total / ratings.length;
            const roundedAverage = Math.round(currentAverage);

            stars.textContent =
                "★".repeat(roundedAverage) +
                "☆".repeat(RATING_SCALE - roundedAverage);
            stars.setAttribute(
                "aria-label",
                `Average rating ${currentAverage.toFixed(1)} out of 5`
            );
            average.textContent = `${currentAverage.toFixed(1)} / 5`;
            count.textContent =
                `${ratings.length} ${ratings.length === 1 ? "rating" : "ratings"}`;
        }

        const userRating = getCurrentRating();
        const account = window.AccountStatus;
        const signedIn =
            account?.isSignedIn === true &&
            getAccountId(account.username).length > 0;

        accountStatus.textContent = signedIn
            ? userRating
                ? `Your current rating: ${userRating.rating} out of 5 stars. You can update it.`
                : "You have not rated this project yet."
            : "Sign in to rate this project.";

        rateButton.textContent = signedIn
            ? userRating ? "Update your rating" : "Rate this project"
            : "Sign in to rate";
    }

    function openDialog() {
        const account = window.AccountStatus;
        const signedIn =
            account?.isSignedIn === true &&
            getAccountId(account.username).length > 0;

        if (!signedIn) {
            status.textContent = "Sign in to rate this project.";
            document.getElementById("accountButton")?.click();
            return;
        }

        const userRating = getCurrentRating();
        dialogForm.reset();
        dialogStatus.textContent = "";

        if (userRating) {
            const selected = dialogForm.querySelector(
                `input[name="rating"][value="${userRating.rating}"]`
            );
            if (selected) {
                selected.checked = true;
            }
        }

        if (typeof dialog.showModal === "function") {
            dialog.showModal();
        } else {
            dialog.setAttribute("open", "");
        }
    }

    async function readExistingRatingSHA(path, token) {
        const response = await fetch(
            apiURL(
                path,
                `?ref=${encodeURIComponent(BRANCH)}`
            ),
            {
                headers: getHeaders(token),
                cache: "no-store"
            }
        );

        if (response.status === 404) {
            return null;
        }

        if (!response.ok) {
            throw new Error(await getErrorMessage(response));
        }

        const existingFile = await response.json();

        if (
            existingFile?.type !== "file" ||
            typeof existingFile.sha !== "string"
        ) {
            throw new Error("GitHub returned an invalid existing rating file.");
        }

        return existingFile.sha;
    }

    async function saveRating(score) {
        const account = window.AccountStatus;
        const username = String(account?.username || "").trim();
        const accountId = getAccountId(username);

        if (
            account?.isSignedIn !== true ||
            !accountId
        ) {
            throw new Error("Sign in before saving a rating.");
        }

        const token = await requestGitHubToken();
        const path =
            `${projectContext.ratingsPath}/${accountId}.json`;
        const sha = await readExistingRatingSHA(path, token);
        const rating = {
            projectId: projectContext.projectID,
            accountId,
            username,
            rating: score,
            updatedAt: new Date().toISOString()
        };
        const body = {
            message: `Rate ${projectContext.title}`,
            content: encodeBase64(
                JSON.stringify(rating, null, 2)
            ),
            branch: BRANCH
        };

        if (sha) {
            body.sha = sha;
        }

        const response = await fetch(apiURL(path), {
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

        const result = await response.json();
        const savedSHA = result?.content?.sha;

        if (typeof savedSHA !== "string") {
            throw new Error("GitHub did not confirm the saved rating.");
        }

        ratings = ratings.filter(item => item.accountId !== accountId);
        ratings.push({
            ...rating,
            sha: savedSHA
        });
    }

    rateButton.addEventListener("click", openDialog);

    window.addEventListener("accountStatusChanged", renderSummary);

    dialogForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (saving) {
            return;
        }

        const formData = new FormData(dialogForm);
        const score = Number(formData.get("rating"));

        if (
            !Number.isInteger(score) ||
            score < 1 ||
            score > RATING_SCALE
        ) {
            dialogStatus.textContent = "Choose a rating from 1 to 5 stars.";
            return;
        }

        saving = true;
        submitButton.disabled = true;
        closeButton.disabled = true;
        dialogStatus.textContent = "Saving your rating...";

        try {
            await saveRating(score);
            renderSummary();
            status.textContent = "Your rating has been saved.";
            dialog.close();
        } catch (error) {
            dialogStatus.textContent =
                `Could not save your rating: ${error.message}`;
            console.error("[Project Ratings] Save failed:", error);
        } finally {
            saving = false;
            submitButton.disabled = false;
            closeButton.disabled = false;
        }
    });

    renderSummary();

    return {
        setRatings(value) {
            ratings = value;
            renderSummary();
        },
        status
    };
}

async function initialize() {
    if (window.ProjectIDLoadPromise) {
        await window.ProjectIDLoadPromise;
    }

    const section = document.querySelector("#ratings");

    if (!section || section.dataset.ratingsLoaded === "true") {
        return false;
    }

    const projectContext = getProjectContext();
    const ratingInterface = createInterface(section, projectContext);

    section.dataset.ratingsLoaded = "true";
    ratingInterface.status.textContent = "Loading ratings...";

    try {
        const ratings = await loadRatings(
            projectContext.ratingsPath,
            projectContext.projectID
        );

        ratingInterface.setRatings(ratings);
        ratingInterface.status.textContent = "";
    } catch (error) {
        ratingInterface.status.textContent =
            `Could not load ratings: ${error.message}`;
        console.error("[Project Ratings] Load failed:", error);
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
        const section = document.querySelector("#ratings");

        if (!section || initializationStarted) {
            return;
        }

        initializationStarted = true;

        initialize().catch(error => {
            let status = section.querySelector(".project-rating-status");

            if (!status) {
                status = document.createElement("p");
                status.className = "project-rating-status";
                status.setAttribute("role", "status");
                section.appendChild(status);
            }

            status.textContent =
                `Ratings could not be initialized: ${error.message}`;
            console.error(
                "[Project Ratings] Initialization failed:",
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
