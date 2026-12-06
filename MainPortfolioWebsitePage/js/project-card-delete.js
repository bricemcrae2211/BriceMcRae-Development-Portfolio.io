
"use strict";

/* =========================================================
   PROJECT DELETE CONTROLLER

   PURPOSE:
   01. Identify the exact clicked project card.
   02. Identify its exact JSON file.
   03. Convert its URL into a GitHub repository path.
   04. Request a manually entered GitHub token.
   05. Validate the token.
   06. Delete only that project's folder.
   07. Remove only that project's card group.

   GITHUB:
   Owner: bricemcrae2211
   Repository: BriceMcRae-Development-Portfolio.io
   Branch: main

   NO TOKEN RETRIEVAL.
   NO TOKEN STORAGE.
   NO OTHER PROJECT DELETION.
========================================================= */

(function () {

    /* =====================================================
       01. GITHUB CONFIGURATION
    ===================================================== */

    const OWNER = "bricemcrae2211";

    const REPOSITORY =
        "BriceMcRae-Development-Portfolio.io";

    const BRANCH = "main";

    const API =
        "https://api.github.com/repos/" +
        OWNER + "/" +
        REPOSITORY;

    const GITHUB_BASE =
        "https://github.com/" +
        OWNER + "/" +
        REPOSITORY +
        "/tree/" + BRANCH + "/";

    const MAX_RETRIES = 3;

    let deletionInProgress = false;


    /* =====================================================
       02. GENERAL HELPERS
    ===================================================== */

    function createError(message, status = 0) {

        const error = new Error(message);

        error.status = status;

        return error;

    }


    function encodeGitHubPath(path) {

        return path
            .split("/")
            .map(encodeURIComponent)
            .join("/");

    }


    function normalizePath(path) {

        return String(path || "")
            .trim()
            .replace(/\\/g, "/")
            .replace(/^\/+/, "")
            .replace(/\/+/g, "/")
            .replace(/\/$/, "");

    }


    /* =====================================================
       03. MANUALLY REQUEST GITHUB TOKEN

       No automatic token retrieval.
       No localStorage.
       No sessionStorage.
       No IndexedDB.
    ===================================================== */

    function requestGitHubToken() {

        const token = window.prompt(

            "ENTER YOUR GITHUB PERSONAL ACCESS TOKEN.\n\n" +

            "The token must have permission to read and " +
            "modify repository contents."

        );

        if (token === null) {

            throw new Error(
                "Deletion cancelled. No token entered."
            );

        }

        const cleanToken = token.trim();

        if (!cleanToken) {

            throw new Error(
                "GitHub token cannot be empty."
            );

        }

        return cleanToken;

    }


    /* =====================================================
       04. GITHUB API REQUEST
    ===================================================== */

    async function githubRequest(
        url,
        token,
        options = {},
        operation = "GitHub request"
    ) {

        let response;

        try {

            response = await fetch(url, {

                ...options,

                headers: {

                    "Authorization": "Bearer " + token,

                    "Accept":
                        "application/vnd.github+json",

                    "X-GitHub-Api-Version":
                        "2022-11-28",

                    ...(options.body ? {
                        "Content-Type": "application/json"
                    } : {}),

                    ...(options.headers || {})

                }

            });

        } catch (error) {

            throw createError(
                operation + ": " + error.message
            );

        }

        const responseText = await response.text();

        let data = {};

        try {

            data = responseText
                ? JSON.parse(responseText)
                : {};

        } catch {

            data = {
                message: responseText
            };

        }

        if (!response.ok) {

            throw createError(

                operation +
                "\nHTTP: " + response.status +
                "\nGitHub: " +
                (data.message || response.statusText),

                response.status

            );

        }

        return data;

    }


    /* =====================================================
       05. VALIDATE GITHUB TOKEN
    ===================================================== */

    async function validateToken(token) {

        await githubRequest(

            API,

            token,

            {},

            "GITHUB TOKEN VALIDATION"

        );

        return true;

    }


    /* =====================================================
       06. IDENTIFY THE EXACT CLICKED CARD

       IMPORTANT:

       The delete button is inside the card iframe.

       window.frameElement identifies the exact iframe
       containing the clicked button.

       The iframe belongs to one projectGroup.

       We never search for a different project card.
    ===================================================== */

    function getClickedProjectGroup(button) {

        const frame = window.frameElement;

        if (!frame) {

            throw new Error(
                "Cannot identify the project card iframe. " +
                "The delete controller must run inside " +
                "the project card."
            );

        }

        const projectGroup =
            frame.closest(".projectGroup");

        if (!projectGroup) {

            throw new Error(
                "The clicked card does not belong to " +
                "a .projectGroup."
            );

        }

        const cardFrame =
            projectGroup.querySelector(
                'iframe[data-slot-type="project-card"]'
            );

        if (cardFrame !== frame) {

            throw new Error(
                "The clicked button does not belong to " +
                "the registered project card iframe."
            );

        }

        if (
            frame.dataset.slotType !== "project-card"
        ) {

            throw new Error(
                "Deletion is only permitted from a " +
                "project-card iframe."
            );

        }

        return {

            frame,

            projectGroup

        };

    }


    /* =====================================================
       07. GET PROJECT JSON URL
    ===================================================== */

    function getProjectJSONURL(frame, projectGroup) {

        const framePath =
            frame.dataset.projectPath;

        const groupPath =
            projectGroup.dataset.projectPath;

        if (!framePath || !groupPath) {

            throw new Error(
                "The selected project is missing its " +
                "project path."
            );

        }

        let frameURL;
        let groupURL;

        try {

            frameURL = new URL(
                framePath,
                window.location.href
            );

            groupURL = new URL(
                groupPath,
                window.location.href
            );

        } catch {

            throw new Error(
                "The selected project contains an invalid URL."
            );

        }

        if (frameURL.href !== groupURL.href) {

            throw new Error(
                "The card iframe path does not match " +
                "its parent project group. Deletion stopped."
            );

        }

        if (
            frameURL.origin !== window.location.origin
        ) {

            throw new Error(
                "The project card URL is not from " +
                "the current website."
            );

        }

        if (!/\.json$/i.test(frameURL.pathname)) {

            throw new Error(
                "The selected card does not reference " +
                "a JSON project file."
            );

        }

        return frameURL;

    }


    /* =====================================================
       08. CONVERT PROJECT URL TO GITHUB PATH

       ProjectLoader supplies the exact projects folder URL.

       Example:

       Website URL:
       /BriceMcRae-Development-Portfolio.io/projects/
       /AnchorBound/project.json

       GitHub path:
       projects/AnchorBound/project.json

       Only direct project JSON files are accepted.
    ===================================================== */

    function getProjectJSONPath(frame, projectGroup) {

        const projectURL =
            getProjectJSONURL(frame, projectGroup);

        const parentWindow = window.parent;

        if (
            !parentWindow ||
            parentWindow === window
        ) {

            throw new Error(
                "Could not access the My Projects parent page."
            );

        }

        const loader =
            parentWindow.ProjectLoader;

        if (
            !loader ||
            typeof loader.getProjectFolderURL !== "function"
        ) {

            throw new Error(
                "ProjectLoader.getProjectFolderURL() " +
                "is unavailable on the parent page."
            );

        }

        const projectsRootURL = new URL(
            loader.getProjectFolderURL()
        );

        if (
            projectsRootURL.origin !== projectURL.origin
        ) {

            throw new Error(
                "Project URL and projects directory " +
                "have different origins."
            );

        }

        const rootPath =
            projectsRootURL.pathname.endsWith("/")
                ? projectsRootURL.pathname
                : projectsRootURL.pathname + "/";

        if (
            !projectURL.pathname.startsWith(rootPath)
        ) {

            throw new Error(
                "The selected JSON file is outside " +
                "the projects directory."
            );

        }

        const encodedRelativePath =
            projectURL.pathname.slice(rootPath.length);

        let relativePath;

        try {

            relativePath = encodedRelativePath
                .split("/")
                .map(segment =>
                    decodeURIComponent(segment)
                )
                .join("/");

        } catch {

            throw new Error(
                "The selected project path contains " +
                "invalid URL encoding."
            );

        }

        const jsonPath =
            normalizePath(
                "projects/" + relativePath
            );

        const segments = jsonPath.split("/");

        if (
            segments.length !== 3 ||
            segments[0] !== "projects" ||
            !segments[1] ||
            !/\.json$/i.test(segments[2])
        ) {

            throw new Error(
                "Invalid project JSON structure.\n\n" +
                "Expected:\n" +
                "projects/PROJECT_FOLDER/PROJECT.json\n\n" +
                "Received:\n" +
                jsonPath
            );

        }

        if (
            segments.some(segment =>
                segment === "." ||
                segment === ".." ||
                !segment
            )
        ) {

            throw new Error(
                "Invalid project path segments."
            );

        }

        return jsonPath;

    }


    /* =====================================================
       09. GET EXACT PROJECT FOLDER
    ===================================================== */

    function getProjectFolderPath(jsonPath) {

        const segments = jsonPath.split("/");

        if (
            segments.length !== 3 ||
            segments[0] !== "projects"
        ) {

            throw new Error(
                "Cannot determine the exact project folder."
            );

        }

        return (
            segments[0] + "/" +
            segments[1]
        );

    }


    /* =====================================================
       10. GET LATEST BRANCH TREE
    ===================================================== */

    async function getLatestRootTree(token) {

        const reference = await githubRequest(

            API +
            "/git/ref/heads/" +
            encodeURIComponent(BRANCH),

            token,

            {},

            "READ GITHUB BRANCH"

        );

        const commit = await githubRequest(

            API +
            "/git/commits/" +
            reference.object.sha,

            token,

            {},

            "READ LATEST GITHUB COMMIT"

        );

        return commit.tree.sha;

    }


    /* =====================================================
       11. FIND EXACT PROJECT DIRECTORY
    ===================================================== */

    async function findProjectDirectory(
        folderPath,
        token
    ) {

        const segments =
            folderPath.split("/");

        let treeSHA =
            await getLatestRootTree(token);

        for (const segment of segments) {

            const tree = await githubRequest(

                API +
                "/git/trees/" +
                treeSHA,

                token,

                {},

                "FIND PROJECT DIRECTORY: " +
                segment

            );

            if (!Array.isArray(tree.tree)) {

                throw new Error(
                    "GitHub returned an invalid directory tree."
                );

            }

            const directory = tree.tree.find(item =>

                item.type === "tree" &&
                item.path === segment

            );

            if (!directory) {

                throw new Error(
                    "PROJECT DIRECTORY NOT FOUND:\n" +
                    folderPath
                );

            }

            treeSHA = directory.sha;

        }

        return treeSHA;

    }


    /* =====================================================
       12. COLLECT FILES IN SELECTED PROJECT

       Includes nested folders.

       Does not collect files from other projects.
    ===================================================== */

    async function getProjectFiles(
        folderPath,
        token
    ) {

        const rootSHA =
            await findProjectDirectory(
                folderPath,
                token
            );

        const files = [];

        const visitedTrees = new Set();

        async function collectFiles(
            treeSHA,
            currentPath
        ) {

            if (visitedTrees.has(treeSHA)) {

                throw new Error(
                    "Repeated Git tree detected. " +
                    "Deletion stopped."
                );

            }

            visitedTrees.add(treeSHA);

            const tree = await githubRequest(

                API +
                "/git/trees/" +
                treeSHA,

                token,

                {},

                "READ PROJECT TREE: " +
                currentPath

            );

            if (tree.truncated) {

                throw new Error(
                    "GitHub returned an incomplete tree:\n" +
                    currentPath
                );

            }

            if (!Array.isArray(tree.tree)) {

                throw new Error(
                    "Invalid GitHub tree response:\n" +
                    currentPath
                );

            }

            for (const item of tree.tree) {

                const itemPath =
                    currentPath + "/" + item.path;

                if (item.type === "blob") {

                    files.push({

                        path: itemPath,

                        sha: item.sha

                    });

                } else if (item.type === "tree") {

                    await collectFiles(
                        item.sha,
                        itemPath
                    );

                } else if (item.type === "commit") {

                    throw new Error(
                        "Git submodule detected:\n" +
                        itemPath +
                        "\nDeletion stopped."
                    );

                }

            }

        }

        await collectFiles(
            rootSHA,
            folderPath
        );

        if (files.length === 0) {

            throw new Error(
                "No files were found inside:\n" +
                folderPath
            );

        }

        return files;

    }


    /* =====================================================
       13. GET CURRENT FILE SHA
    ===================================================== */

    async function getCurrentFile(
        filePath,
        token
    ) {

        return githubRequest(

            API +
            "/contents/" +
            encodeGitHubPath(filePath) +
            "?ref=" +
            encodeURIComponent(BRANCH),

            token,

            {},

            "READ FILE: " + filePath

        );

    }


    /* =====================================================
       14. DELETE ONE FILE
    ===================================================== */

    async function deleteFile(
        filePath,
        token
    ) {

        let lastError = null;

        for (
            let attempt = 1;
            attempt <= MAX_RETRIES;
            attempt++
        ) {

            try {

                const currentFile =
                    await getCurrentFile(
                        filePath,
                        token
                    );

                if (!currentFile.sha) {

                    throw new Error(
                        "GitHub did not return a file SHA."
                    );

                }

                await githubRequest(

                    API +
                    "/contents/" +
                    encodeGitHubPath(filePath),

                    token,

                    {

                        method: "DELETE",

                        body: JSON.stringify({

                            message:
                                "Delete project file: " +
                                filePath,

                            sha: currentFile.sha,

                            branch: BRANCH

                        })

                    },

                    "DELETE FILE: " + filePath

                );

                return true;

            } catch (error) {

                lastError = error;

                if (error.status === 404) {

                    return true;

                }

                if (attempt < MAX_RETRIES) {

                    await new Promise(resolve => {

                        window.setTimeout(
                            resolve,
                            500 * attempt
                        );

                    });

                }

            }

        }

        throw new Error(

            "Could not delete:\n" +
            filePath +
            "\n\n" +
            (lastError?.message || "Unknown GitHub error.")

        );

    }


    /* =====================================================
       15. DELETE SELECTED PROJECT FOLDER
    ===================================================== */

    async function deleteProjectFolder(
        folderPath,
        token
    ) {

        const files = await getProjectFiles(
            folderPath,
            token
        );

        const result = {

            totalFiles: files.length,

            deletedCount: 0,

            failedFiles: []

        };

        for (const file of files) {

            try {

                await deleteFile(
                    file.path,
                    token
                );

                result.deletedCount++;

                console.log(
                    "[PROJECT DELETE] DELETED:",
                    file.path
                );

            } catch (error) {

                result.failedFiles.push({

                    path: file.path,

                    reason: error.message

                });

                console.error(
                    "[PROJECT DELETE] FAILED:",
                    file.path,
                    error
                );

            }

        }

        return result;

    }


    /* =====================================================
       16. OPEN GITHUB PROJECT FOLDER
    ===================================================== */

    function openGitHubFolder(folderPath) {

        const url =
            GITHUB_BASE +
            encodeGitHubPath(folderPath);

        window.open(
            url,
            "_blank",
            "noopener,noreferrer"
        );

        return url;

    }


    /* =====================================================
       17. UPDATE PROJECT PAGE COUNTERS

       Only called after successful deletion.
    ===================================================== */

    function updateParentProjectDisplay(projectGroup) {

        const parentDocument =
            window.parent.document;

        const container =
            parentDocument.getElementById(
                "projectCardsContainer"
            );

        if (!container) return;

        projectGroup.remove();

        const remainingGroups =
            container.querySelectorAll(".projectGroup");

        const count =
            remainingGroups.length;

        const projectCountElement =
            parentDocument.getElementById(
                "projectCount"
            );

        const jsonFoundCount =
            parentDocument.getElementById(
                "jsonFoundCount"
            );

        const emptyMessage =
            parentDocument.getElementById(
                "projectsEmpty"
            );

        if (projectCountElement) {

            projectCountElement.textContent =
                count + (count === 1
                    ? " Project"
                    : " Projects");

        }

        if (jsonFoundCount) {

            jsonFoundCount.textContent =
                String(count);

        }

        if (emptyMessage) {

            emptyMessage.hidden = count > 0;

        }

    }


    /* =====================================================
       18. DISPLAY FAILURE DETAILS
    ===================================================== */

    function showFailure(folderPath, result) {

        let message =

            "PROJECT DELETION INCOMPLETE\n\n" +

            "PROJECT:\n" +
            folderPath +

            "\n\nDELETED FILES:\n" +
            result.deletedCount +
            " / " +
            result.totalFiles +

            "\n\nFAILED FILES:\n";

        result.failedFiles.forEach((file, index) => {

            message +=

                "\n" +
                (index + 1) +
                ". " +
                file.path +

                "\n" +
                file.reason +
                "\n";

        });

        window.alert(message);

        openGitHubFolder(folderPath);

    }


    /* =====================================================
       19. HANDLE DELETE BUTTON
    ===================================================== */

    async function handleDelete(button) {

        if (deletionInProgress) {

            window.alert(
                "Another project deletion is already running."
            );

            return;

        }

        let projectGroup = null;

        let folderPath = null;

        const originalButtonText =
            button.textContent;

        let buttonDisabled = false;

        try {

            /* =============================================
               IDENTIFY EXACT CARD
            ============================================= */

            const selected =
                getClickedProjectGroup(button);

            projectGroup =
                selected.projectGroup;

            const frame =
                selected.frame;


            /* =============================================
               IDENTIFY EXACT JSON FILE
            ============================================= */

            const jsonPath =
                getProjectJSONPath(
                    frame,
                    projectGroup
                );

            folderPath =
                getProjectFolderPath(jsonPath);


            /* =============================================
               REQUEST MANUAL TOKEN
            ============================================= */

            const token =
                requestGitHubToken();


            /* =============================================
               PREVENT DUPLICATE DELETION
            ============================================= */

            deletionInProgress = true;

            button.disabled = true;

            buttonDisabled = true;

            button.textContent =
                "Validating Token...";


            /* =============================================
               VALIDATE TOKEN
            ============================================= */

            await validateToken(token);


            /* =============================================
               CONFIRM EXACT PROJECT
            ============================================= */

            const confirmed = window.confirm(

                "DELETE THIS PROJECT FROM GITHUB?\n\n" +

                "PROJECT FOLDER:\n" +
                folderPath +

                "\n\nPROJECT JSON:\n" +
                jsonPath +

                "\n\nALL FILES AND NESTED FOLDERS " +
                "INSIDE THIS PROJECT FOLDER WILL BE DELETED.\n\n" +

                "NO OTHER PROJECT FOLDERS WILL BE DELETED."

            );

            if (!confirmed) {

                return;

            }


            /* =============================================
               DELETE EXACT PROJECT
            ============================================= */

            button.textContent =
                "Deleting Project...";

            const result =
                await deleteProjectFolder(
                    folderPath,
                    token
                );


            /* =============================================
               VERIFY COMPLETE DELETION
            ============================================= */

            if (
                result.failedFiles.length > 0 ||
                result.deletedCount !== result.totalFiles
            ) {

                showFailure(
                    folderPath,
                    result
                );

                return;

            }


            /* =============================================
               REMOVE ONLY SELECTED CARD GROUP
            ============================================= */

            updateParentProjectDisplay(
                projectGroup
            );


            /* =============================================
               SUCCESS
            ============================================= */

            console.log(
                "[PROJECT DELETE] SUCCESS",
                {
                    folder: folderPath,
                    deletedFiles: result.deletedCount
                }
            );

            window.alert(

                "PROJECT SUCCESSFULLY DELETED.\n\n" +

                "PROJECT:\n" +
                folderPath +

                "\n\nFILES DELETED:\n" +
                result.deletedCount

            );


        } catch (error) {

            console.error(
                "[PROJECT DELETE FAILURE]",
                error
            );

            window.alert(

                "PROJECT DELETION FAILED.\n\n" +

                "PROJECT:\n" +
                (folderPath || "Not identified") +

                "\n\nREASON:\n" +
                error.message

            );

        } finally {

            deletionInProgress = false;

            if (buttonDisabled) {

                button.disabled = false;

            }

            button.textContent =
                originalButtonText;

        }

    }


    /* =====================================================
       20. INITIALIZE DELETE BUTTON LISTENER
    ===================================================== */

    function initialize() {

        document.addEventListener(
            "click",

            function (event) {

                const target = event.target;

                if (
                    !target ||
                    typeof target.closest !== "function"
                ) {
                    return;
                }

                const button =
                    target.closest(
                        "[data-delete-project-button]"
                    );

                if (!button) return;

                event.preventDefault();

                event.stopPropagation();

                handleDelete(button);

            },

            true
        );

        console.log(
            "[PROJECT DELETE] Controller initialized."
        );

    }


    /* =====================================================
       21. START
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

})();
