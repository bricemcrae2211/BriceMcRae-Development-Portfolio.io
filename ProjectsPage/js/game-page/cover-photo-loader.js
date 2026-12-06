
"use strict";

document.addEventListener("DOMContentLoaded", async () => {

    /* =====================================================
       SETTINGS
    ===================================================== */

    const STORAGE_KEY = "selectedProjectInformation";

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

    function normalizeProjectJsonPath(value) {

        if (typeof value !== "string" || !value.trim()) {
            throw new Error(
                "The selected project does not include its JSON file path."
            );
        }

        let pathname = value.trim().replace(/\\/g, "/");

        try {
            pathname = new URL(pathname, document.baseURI).pathname;
        } catch {
            // Continue with the normalized path when it is not a URL.
        }

        const segments = pathname.split("/").filter(Boolean);
        const projectsIndex = segments
            .map(segment => segment.toLowerCase())
            .lastIndexOf("projects");

        if (projectsIndex < 0) {
            throw new Error(
                "The project JSON path is not inside the local projects folder."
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


    /* =====================================================
       GET COVER IMAGE PATH
    ===================================================== */

    function getCoverImagePath(project) {

        const exportedCover = project.exportedFiles?.images?.find(image =>
            image &&
            typeof image.path === "string" &&
            /cover/i.test(image.name || image.path)
        );

        const coverPath = [
            project.projectImages?.cover ||
            project.projectImages?.coverImage ||
            project.coverImage ||
            project.imageURL ||
            project.image,
            exportedCover?.path
        ].find(value =>
            typeof value === "string" &&
            value.trim()
        );

        if (
            typeof coverPath !== "string" ||
            !coverPath.trim()
        ) {
            throw new Error(
                "The project JSON does not contain a cover-image path."
            );
        }

        return coverPath.trim().replace(/\\/g, "/");
    }


    /* =====================================================
       BUILD COVER IMAGE URL
    ===================================================== */

    function encodePath(path) {

        return path
            .split("/")
            .map(segment => {
                try {
                    return encodeURIComponent(decodeURIComponent(segment));
                } catch {
                    return encodeURIComponent(segment);
                }
            })
            .join("/");

    }


    function getLocalProjectDirectory(jsonFilePath) {

        const repositoryRoot = new URL(
            "../../../",
            document.baseURI
        );
        const projectJSONURL = new URL(
            encodePath(jsonFilePath),
            repositoryRoot
        );

        return new URL("./", projectJSONURL);
    }


    function getCoverImageUrl(projectDirectoryURL, coverPath) {

        let normalizedPath = coverPath;
        let isRepositoryPath = false;

        if (/^https?:\/\//i.test(normalizedPath)) {
            const imageURL = new URL(normalizedPath);
            const segments = imageURL.pathname.split("/").filter(Boolean);
            const projectsIndex = segments
                .map(segment => segment.toLowerCase())
                .lastIndexOf("projects");

            if (projectsIndex < 0) {
                throw new Error(
                    "The cover URL does not identify an image inside the project folder."
                );
            }

            normalizedPath = segments
                .slice(projectsIndex)
                .map(segment => decodeURIComponent(segment))
                .join("/");
            isRepositoryPath = true;
        }

        const pathParts = normalizedPath
            .replace(/\\/g, "/")
            .split("/")
            .filter(Boolean);

        if (
            pathParts.length === 0 ||
            pathParts.some(part => part === "." || part === "..")
        ) {
            throw new Error(
                `The project cover path is invalid: "${coverPath}".`
            );
        }

        if (pathParts[0].toLowerCase() === "projects") {
            isRepositoryPath = true;
            pathParts.shift();
        }

        const baseURL = isRepositoryPath
            ? new URL("../../../", document.baseURI)
            : projectDirectoryURL;
        const relativePath = isRepositoryPath
            ? `projects/${pathParts.join("/")}`
            : pathParts.join("/");

        return new URL(
            encodePath(relativePath),
            baseURL
        ).href;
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

        if (window.ProjectIDLoadPromise) {
            await window.ProjectIDLoadPromise;
        }

        // Read selected project information.
        const selectedProject =
            getSelectedProject();

        const project =
            selectedProject.project;

        if (!project || typeof project !== "object") {
            throw new Error(
                "The selected project information does not contain project data."
            );
        }

        const jsonFilePath =
            normalizeProjectJsonPath(
                selectedProject.jsonFile?.path ||
                selectedProject.jsonFilePath ||
                selectedProject.filePath
            );


        const coverPath =
            getCoverImagePath(project);

        const coverImageUrl =
            getCoverImageUrl(
                getLocalProjectDirectory(jsonFilePath),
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
