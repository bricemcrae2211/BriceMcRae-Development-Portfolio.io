"use strict";

/* =========================================================
   GAME PROJECT JSON PATH FINDER
   ES MODULE: finds the selected project's JSON file/folder
   and resolves screenshot paths relative to that folder.
========================================================= */

export function createProjectPathFinder() {
    const STORAGE_KEY = "selectedProjectInformation";

    function getSavedRecord() {
        try {
            const value = localStorage.getItem(STORAGE_KEY);
            return value ? JSON.parse(value) : null;
        } catch (error) {
            console.error("[JSON Path Finder] Could not read transfer record:", error);
            return null;
        }
    }

    function getLoaderRecord() {
        try {
            return window.ProjectInformationLoader?.get?.() || null;
        } catch (error) {
            console.error("[JSON Path Finder] ProjectInformationLoader.get() failed:", error);
            return null;
        }
    }

    function getSources() {
        return [
            getLoaderRecord(),
            getSavedRecord(),
            window.SelectedProjectInformation,
            window.selectedProjectInformation
        ].filter(Boolean);
    }

    function findJSONFilePath() {
        const candidates = [];

        for (const source of getSources()) {
            candidates.push(
                source.completeSavedRecord?.jsonFile?.url,
                source.jsonFile?.url,
                source.projectInformation?.jsonPath,
                source.jsonFile?.path,
                source.jsonPath,
                source.jsonFilePath,
                source.projectJSONPath,
                source.projectJsonPath,
                source.projectFilePath,
                source.projectReferences?.jsonFile?.path,
                source.projectReferences?.jsonFile?.url,
                source.projectReferences?.jsonPath,
                source.completeSavedRecord?.jsonFile?.path,
                source.completeSavedRecord?.jsonPath,
                source.completeSavedRecord?.jsonFilePath,
                source.completeSavedRecord?.project?.jsonPath,
                source.completeSavedRecord?.project?.jsonFilePath
            );
        }

        const found = candidates.find(value =>
            typeof value === "string" &&
            value.trim() !== "" &&
            value.trim() !== "Not received"
        );

        return found ? found.trim().replace(/\\/g, "/") : "";
    }

    function getJSONFolderPath(jsonFilePath = findJSONFilePath()) {
        if (!jsonFilePath) return "";

        if (/^https?:\/\//i.test(jsonFilePath)) {
            try {
                return new URL("./", jsonFilePath).href;
            } catch (error) {
                console.error("[JSON Path Finder] Could not resolve URL folder:", error);
                return "";
            }
        }

        const slash = jsonFilePath.lastIndexOf("/");
        return slash >= 0 ? jsonFilePath.substring(0, slash + 1) : "";
    }

    const jsonFilePath = findJSONFilePath();
    const jsonFolderPath = getJSONFolderPath(jsonFilePath);

    function resolveScreenshotPath(originalPath) {
        if (typeof originalPath !== "string" || !originalPath.trim()) return "";

        const path = originalPath.trim().replace(/\\/g, "/");

        if (/^(https?:|data:|blob:|\/\/)/i.test(path)) return path;
        if (path.startsWith("/")) return path;

        // Preserve paths explicitly rooted from the game-page location.
        if (path.startsWith("../")) return path;

        // A repository-root projects path is relative to the game-page folder.
        if (path.startsWith("projects/")) return "../" + path;

        if (!jsonFolderPath) {
            console.error("[JSON Path Finder] JSON folder is missing; cannot resolve:", path);
            return "";
        }

        if (/^https?:\/\//i.test(jsonFolderPath)) {
            try {
                return new URL(path, jsonFolderPath).href;
            } catch (error) {
                console.error("[JSON Path Finder] Could not resolve screenshot URL:", error);
                return "";
            }
        }

        const folder = jsonFolderPath.replace(/\/+$/, "");
        const folderName = folder.substring(folder.lastIndexOf("/") + 1);
        const relativePath = folderName && path.startsWith(folderName + "/")
            ? path.substring(folderName.length + 1)
            : path;

        return folder + "/" + relativePath;
    }

    const result = {
        success: Boolean(jsonFilePath && jsonFolderPath),
        jsonFilePath,
        jsonFolderPath,
        resolveScreenshotPath
    };

    console.log("[JSON Path Finder] JSON file:", jsonFilePath || "NOT FOUND");
    console.log("[JSON Path Finder] JSON folder:", jsonFolderPath || "NOT FOUND");

    return result;
}
