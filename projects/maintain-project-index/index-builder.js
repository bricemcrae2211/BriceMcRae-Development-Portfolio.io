
"use strict";

export function buildProjectIndex(results) {

    const validJSONByFolder = new Map(
        results.discoveredJSONFiles
            .filter(file =>
                file.valid === true &&
                file.name === "project.json"
            )
            .map(file => [file.folder, ["project.json"]])
    );

    const projects = results.projectFolders.map(folder => ({
        name: folder.name,
        folder: `${folder.name}/`,
        jsonFiles: validJSONByFolder.get(folder.name) || []
    }));

    results.indexData = {
        projects
    };

    return results.indexData;
}
