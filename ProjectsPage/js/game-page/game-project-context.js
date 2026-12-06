"use strict";

const STORAGE_KEY = "selectedProjectInformation";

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

export function getProjectContext() {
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

    const projectPath = [
        "projects",
        ...projectFolderSegments
    ];

    return {
        project,
        projectID,
        title:
            project.projectTitle ||
            project.title ||
            project.name ||
            projectID,
        projectFolderPath: projectPath.join("/"),
        commentsPath: [
            ...projectPath,
            "comments",
            projectID
        ].join("/"),
        ratingsPath: [
            ...projectPath,
            "ratings",
            projectID
        ].join("/")
    };
}
