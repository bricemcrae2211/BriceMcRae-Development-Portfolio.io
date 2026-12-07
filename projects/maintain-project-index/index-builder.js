"use strict";

export function buildProjectIndex(results) {

    // Only include folders containing a valid project.json.
    const validJSONByFolder = new Map(
        results.discoveredJSONFiles
            .filter(file =>
                file.valid === true &&
                file.name === "project.json"
            )
            .map(file => [file.folder, ["project.json"]])
    );

    // Only retain project folders that have a valid project.json.
    const projects = results.projectFolders
        .filter(folder => validJSONByFolder.has(folder.name))
        .map(folder => ({
            name: folder.name,
            folder: `${folder.name}/`,
            jsonFiles: validJSONByFolder.get(folder.name)
        }));

    results.indexData = { projects };

    return results.indexData;
}