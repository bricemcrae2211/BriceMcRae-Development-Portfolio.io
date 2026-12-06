
/* =====================================
   PROJECT STATUS TRACKER
   GLOBAL PORTFOLIO ACCESS
===================================== */

(function () {

    "use strict";

    // Prevent multiple copies from creating separate trackers.
    if (window.ProjectStatusTracker) {
        return;
    }

    const ProjectStatusTracker = {

        statuses: {},

        update: function (name, value) {

            this.statuses[name] = Boolean(value);

            this.render();

            console.log(
                `[PROJECT STATUS] ${name}: ${value ? "ON" : "OFF"}`
            );

        },

        get: function (name) {

            return this.statuses[name] ?? false;

        },

        getAll: function () {

            return { ...this.statuses };

        },

        render: function () {

            const statusElement =
                document.getElementById("projectLoadStatus");

            if (!statusElement) {
                return;
            }

            let statusContainer =
                statusElement.querySelector(
                    ".projectFeatureStatuses"
                );

            if (!statusContainer) {

                statusContainer =
                    document.createElement("div");

                statusContainer.className =
                    "projectFeatureStatuses";

                statusElement.appendChild(statusContainer);

            }

            const statusLines = Object.entries(
                this.statuses
            ).map(function ([name, value]) {

                return `${name}: ${value ? "ON" : "OFF"}`;

            });

            statusContainer.textContent =
                statusLines.join(" | ");

        }

    };

    // Make tracker available to all scripts
    // executing in the top-level portfolio document.
    window.ProjectStatusTracker = ProjectStatusTracker;

    console.log(
        "[PROJECT STATUS] Global status tracker initialized."
    );

})();
