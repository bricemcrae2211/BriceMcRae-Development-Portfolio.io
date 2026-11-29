
"use strict";

document.addEventListener("DOMContentLoaded", async () => {

    /* =====================================================
       SETTINGS
    ===================================================== */

    const STORAGE_KEY = "selectedProjectInformation";

    const GITHUB_OWNER = "bricemcrae2211";
    const GITHUB_REPOSITORY = "BriceMcRae-Development-Portfolio.io";
    const GITHUB_BRANCH = "main";

    const PROJECTS_FOLDER = "projects";


    /* =====================================================
       ELEMENTS
    ===================================================== */

    const coverContainer =
        document.getElementById("gameCoverContainer");

    const coverImage =
        document.getElementById("coverImage");

    const coverImageMissing =
        document.getElementById("coverImageMissing");

    if (!coverContainer || !coverImage) {
        console.error("Game cover elements were not found.");
        return;
    }


    /* =====================================================
       PREPARE DISPLAY
    ===================================================== */

    coverImage.hidden = true;
    coverImage.removeAttribute("src");

    if (coverImageMissing) {
        coverImageMissing.hidden = true;
    }

    let status =
        document.getElementById("coverImageStatus");

    if (!status) {
        status = document.createElement("div");
        status.id = "coverImageStatus";
        status.className = "cover-image-status";

        coverContainer.appendChild(status);
    }

    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.textContent = "UNAVAILABLE";
    status.className = "cover-image-status unavailable";
    status.hidden = true;


    /* =====================================================
       READ SELECTED PROJECT INFORMATION
    ===================================================== */

    function getSelectedProject() {

        const storedInformation =
            localStorage.getItem(STORAGE_KEY);

        if (!storedInformation) {
            throw new Error(
                "No selected project information was found."
            );
        }

        let project;

        try {
            project = JSON.parse(storedInformation);
        } catch {
            throw new Error(
                "Selected project information contains invalid JSON."
            );
        }

        if (!project || typeof project !== "object") {
            throw new Error(
                "Selected project information is invalid."
            );
        }

        return project;
    }


    /* =====================================================
       GET PROJECT JSON PATH
    ===================================================== */

    function getProjectJsonPath(project) {

        const jsonFilePath =
            project.jsonFile?.path ||
            project.jsonFilePath ||
            project.filePath;

        if (
            typeof jsonFilePath !== "string" ||
            !jsonFilePath.trim()
        ) {
            throw new Error(
                "The selected project does not include its JSON file path."
            );
        }

        return jsonFilePath
            .trim()
            .replace(/^\/+/, "");
    }


    /* =====================================================
       GITHUB CONTENTS API
    ===================================================== */

    async function getGitHubContents(path) {

        const encodedPath = path
            .split("/")
            .map(encodeURIComponent)
            .join("/");

        const url =
            `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPOSITORY}/contents/${encodedPath}?ref=${encodeURIComponent(GITHUB_BRANCH)}`;

        const response = await fetch(url, {
            method: "GET",
            headers: {
                "Accept": "application/vnd.github+json"
            },
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error(
                `GitHub could not load "${path}" (HTTP ${response.status}).`
            );
        }

        return response.json();
    }


    /* =====================================================
       READ PROJECT JSON
    ===================================================== */

    async function readProjectJson(jsonFilePath) {

        const file =
            await getGitHubContents(jsonFilePath);

        if (!file || file.type !== "file") {
            throw new Error(
                `Project JSON file was not found at "${jsonFilePath}".`
            );
        }

        let project;

        if (file.download_url) {

            const response = await fetch(file.download_url, {
                cache: "no-store"
            });

            if (!response.ok) {
                throw new Error(
                    `Project JSON download failed (HTTP ${response.status}).`
                );
            }

            project = await response.json();

        } else if (file.content) {

            const decoded = atob(
                file.content.replace(/\s/g, "")
            );

            const bytes = Uint8Array.from(
                decoded,
                character => character.charCodeAt(0)
            );

            project = JSON.parse(
                new TextDecoder().decode(bytes)
            );

        } else {

            throw new Error(
                "Project JSON has no readable content."
            );
        }

        return project;
    }


    /* =====================================================
       GET COVER IMAGE PATH
    ===================================================== */

    function getCoverImagePath(project) {

        const coverPath =
            project.projectImages?.cover ||
            project.projectImages?.coverImage ||
            project.coverImage ||
            project.imageURL ||
            project.image;

        if (
            typeof coverPath !== "string" ||
            !coverPath.trim()
        ) {
            throw new Error(
                "The project JSON does not contain a cover-image path."
            );
        }

        const normalizedPath =
            coverPath.trim().replace(/\\/g, "/");

        return /^https?:\/\//i.test(normalizedPath)
            ? normalizedPath
            : normalizedPath.replace(/^\/+/, "");
    }


    /* =====================================================
       BUILD COVER IMAGE URL
    ===================================================== */

    function getCoverImageUrl(jsonFilePath, project, coverPath) {

        if (/^https?:\/\//i.test(coverPath)) {
            return coverPath;
        }

        const normalizedCoverPath =
            coverPath.replace(/^\/+/, "");

        let repositoryPath;

        if (
            normalizedCoverPath.startsWith(
                `${PROJECTS_FOLDER}/`
            )
        ) {
            repositoryPath = normalizedCoverPath;

        } else {

            const normalizedJsonPath =
                jsonFilePath.replace(/\\/g, "/");

            const jsonPathSeparatorIndex =
                normalizedJsonPath.lastIndexOf("/");

            const jsonDirectory =
                jsonPathSeparatorIndex === -1
                    ? ""
                    : normalizedJsonPath.slice(
                        0,
                        jsonPathSeparatorIndex
                    );

            const jsonProjectFolder =
                jsonDirectory.startsWith(
                    `${PROJECTS_FOLDER}/`
                )
                    ? jsonDirectory.slice(
                        PROJECTS_FOLDER.length + 1
                    )
                    : "";

            const exportFolder =
                typeof project.exportFolder === "string"
                    ? project.exportFolder
                        .trim()
                        .replace(/\\/g, "/")
                        .replace(/^\/+|\/+$/g, "")
                        .replace(/^projects\//, "")
                    : "";

            const coverAlreadyIncludesProjectFolder =
                [jsonProjectFolder, exportFolder]
                    .filter(Boolean)
                    .some(folder =>
                        normalizedCoverPath.startsWith(
                            folder + "/"
                        )
                    );

            if (coverAlreadyIncludesProjectFolder) {
                repositoryPath =
                    `${PROJECTS_FOLDER}/${normalizedCoverPath}`;

            } else if (
                normalizedCoverPath.startsWith("images/") ||
                normalizedCoverPath.startsWith("image/")
            ) {

                const projectFolder =
                    jsonProjectFolder || exportFolder;

                if (!projectFolder) {
                    throw new Error(
                        `Relative cover path "${coverPath}" cannot be resolved: project JSON "${jsonFilePath}" does not identify its project folder.`
                    );
                }

                repositoryPath =
                    `${PROJECTS_FOLDER}/${projectFolder}/${normalizedCoverPath}`;

            } else {

                repositoryPath =
                    `${PROJECTS_FOLDER}/${normalizedCoverPath}`;

            }

        }

        const encodedPath = repositoryPath
            .split("/")
            .map(encodeURIComponent)
            .join("/");

        return (
            `https://raw.githubusercontent.com/` +
            `${GITHUB_OWNER}/` +
            `${GITHUB_REPOSITORY}/` +
            `${GITHUB_BRANCH}/` +
            `${encodedPath}`
        );
    }


    /* =====================================================
       LOAD COVER IMAGE
    ===================================================== */

    function loadCoverImage(imageUrl, coverPath) {

        return new Promise((resolve, reject) => {

            coverImage.onload = () => {

                coverImage.hidden = false;

                if (coverImageMissing) {
                    coverImageMissing.hidden = true;
                }

                resolve();
            };

            coverImage.onerror = () => {

                coverImage.hidden = true;

                reject(
                    new Error(
                        `Image request failed for JSON cover path "${coverPath}" (resolved URL: ${imageUrl}). Check that the image exists at that location and is publicly accessible.`
                    )
                );
            };

            coverImage.src = imageUrl;
        });
    }


    /* =====================================================
       LOAD SELECTED PROJECT COVER
    ===================================================== */

    try {

        // Read selected project information.
        const selectedProject =
            getSelectedProject();


        // Get actual JSON file path.
        const jsonFilePath =
            getProjectJsonPath(selectedProject);


        // Download and read project.json.
        const project =
            await readProjectJson(jsonFilePath);


        // Read the cover image location directly from the project JSON.
        const coverPath =
            getCoverImagePath(project);

        // Resolve the JSON location inside the repository's projects folder.
        const coverImageUrl =
            getCoverImageUrl(
                jsonFilePath,
                project,
                coverPath
            );


        // Load and display image.
        await loadCoverImage(coverImageUrl, coverPath);


        // Successful image display:
        // No status text.
        // No project name.
        // No JSON filename.

        status.hidden = true;


    } catch (error) {

        // Hide unavailable image.
        coverImage.hidden = true;

        if (coverImageMissing) {
            coverImageMissing.hidden = true;
        }

        // Display only UNAVAILABLE.
        status.hidden = false;

        const reason =
            error instanceof Error
                ? error.message
                : String(error);

        status.textContent =
            `UNAVAILABLE: ${reason}`;
        status.title = reason;
        status.setAttribute(
            "aria-label",
            `Cover image unavailable: ${reason}`
        );

        status.className =
            "cover-image-status unavailable";

        console.error(
            "Unable to load project cover image:",
            error
        );

    }

});
