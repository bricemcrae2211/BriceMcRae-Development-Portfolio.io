"use strict";

window.ProjectCancel = {
    cancelProject() {
        window.dispatchEvent(
            new CustomEvent("projectAddCancelled")
        );
    }
};