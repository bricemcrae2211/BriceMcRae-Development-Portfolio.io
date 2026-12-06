"use strict";
window.ProjectDownloadExporter = (() => {
    function collect(original,state) {
        const originalDownloads = original.projectDownloads || original.downloads || {};
        const stateDownloads = state.projectDownloads || state.downloadData || state.downloads || {};
        const downloads = {...originalDownloads,...stateDownloads};
        const history = state.downloadVersionHistory ?? state.versionHistory ??
            original.downloadVersionHistory ?? original.versionHistory;
        if (history !== undefined && downloads.versionHistory === undefined && downloads.versions === undefined)
            downloads.versionHistory = history;
        return downloads;
    }
    return Object.freeze({collect});
})();