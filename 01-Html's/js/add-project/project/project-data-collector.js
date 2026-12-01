"use strict";
window.ProjectDataCollector = (() => {
    function originalData() {
        const importer = window.ProjectInformationImporter;
        if (importer && typeof importer.getProjectData === "function") return importer.getProjectData() || {};
        if (importer && importer.lastProjectData) return importer.lastProjectData;
        return {};
    }
    function stateData() { return window.ProjectState && typeof window.ProjectState === "object" ? window.ProjectState : {}; }
    function formInformation() {
        const info = {};
        document.querySelectorAll("input, textarea, select").forEach(field => {
            if ((!field.id && !field.name) || ["file","button","submit"].includes(field.type)) return;
            const key = field.id || field.name;
            if (field.type === "checkbox") info[key] = field.checked;
            else if (field.type === "radio") { if (field.checked) info[key] = field.value; }
            else info[key] = field.value;
        });
        return info;
    }
    function images(original,state) {
        const originalImages = original.projectImages || {}, stateImages = state.projectImages || {};
        const result = {...originalImages,...stateImages};
        Object.keys(window.ProjectExportStructure.IMAGE_FOLDERS).forEach(key => {
            if (stateImages[key] !== undefined) result[key] = stateImages[key];
            else if (state[key] !== undefined) result[key] = state[key];
            else if (originalImages[key] === undefined && original[key] !== undefined) result[key] = original[key];
        });
        return result;
    }
    function build() {
        const original = originalData(), state = stateData();
        return {
            ...original,...state,
            formInformation:formInformation(),
            projectImages:images(original,state),
            projectVideos:window.ProjectVideoExporter.collect(original,state),
            projectDownloads:window.ProjectDownloadExporter.collect(original,state),
            exportFormat:"Project ZIP Archive",
            exportedAt:new Date().toISOString()
        };
    }
    return Object.freeze({build,originalData,stateData,formInformation,images});
})();