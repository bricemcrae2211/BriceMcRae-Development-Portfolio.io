"use strict";

/* =========================================================
   GAME SCREENSHOT INFORMATION READER
   ES MODULE: reads projectImages.screenshots and preserves
   each original JSON entry, including entries with no path.
========================================================= */

export function readScreenshotInformation(pathFinder) {
    const loader = window.ProjectInformationLoader;

    if (!loader || typeof loader.get !== "function") {
        console.error("[Screenshot Reader] ProjectInformationLoader not found.");
        return null;
    }

    const loaderInformation = loader.get();

    if (!loaderInformation || loaderInformation.success !== true) {
        console.error("[Screenshot Reader] ProjectInformationLoader is not ready.");
        return null;
    }

    const project = loaderInformation.projectJSON;

    if (!project || typeof project !== "object" || Array.isArray(project)) {
        console.error("[Screenshot Reader] Project JSON is missing.");
        return null;
    }

    if (!pathFinder?.success) {
        console.error("[Screenshot Reader] JSON path information is missing.", pathFinder);
        return null;
    }

    const screenshots = project.projectImages?.screenshots;

    if (!Array.isArray(screenshots)) {
        console.error("[Screenshot Reader] projectImages.screenshots is not an array.");
        return null;
    }

    function getOriginalPath(entry) {
        if (typeof entry === "string") return entry.trim();
        if (!entry || typeof entry !== "object") return "";

        const values = [
            entry.path,
            entry.imagePath,
            entry.image,
            entry.src,
            entry.url
        ];

        const found = values.find(value =>
            typeof value === "string" && value.trim() !== ""
        );

        return found ? found.trim() : "";
    }

    const entries = screenshots.map((entry, index) => {
        const originalPath = getOriginalPath(entry);

        return {
            index: index + 1,
            jsonIndex: index,
            type: "screenshot",
            location: `projectImages.screenshots[${index}]`,
            originalEntry: entry,
            originalPath,
            resolvedPath: originalPath
                ? pathFinder.resolveScreenshotPath(originalPath)
                : "",
            hasImagePath: Boolean(originalPath),
            hasResolvedPath: Boolean(originalPath && pathFinder.resolveScreenshotPath(originalPath)),
            jsonFilePath: pathFinder.jsonFilePath,
            jsonFolderPath: pathFinder.jsonFolderPath
        };
    });

    console.log("[Screenshot Reader] Project JSON found.");
    console.log("[Screenshot Reader] Screenshot entries:", entries.length);

    return { project, entries };
}
