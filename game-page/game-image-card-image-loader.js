
"use strict";

document.addEventListener("DOMContentLoaded", () => {

    /* =====================================================
       SETTINGS
    ===================================================== */

    const INFORMATION_FIELDS = {

        /* =============================================
           GAME INFORMATION
        ============================================= */

        sidebarDeveloper: [
            "developer",
            "developers",
            "developerName",
            "studio",
            "studioName",
            "company",
            "companyName",
            "createdBy"
        ],

        sidebarEngine: [
            "engine",
            "gameEngine",
            "engineName",
            "developmentEngine"
        ],

        sidebarLanguage: [
            "languages",
            "language",
            "programmingLanguage",
            "programmingLanguages",
            "codingLanguage",
            "developmentLanguage"
        ],

        sidebarPlatform: [
            "platforms",
            "platform",
            "targetPlatform",
            "targetPlatforms",
            "supportedPlatforms"
        ],

        sidebarReleaseDate: [
            "completionDate",
            "releaseDate",
            "release",
            "launchDate",
            "publishedDate",
            "expectedReleaseDate"
        ],

        sidebarStatus: [
            "projectStatus",
            "status",
            "developmentStatus",
            "releaseStatus"
        ],

        sidebarGenre: [
            "gameGenre",
            "genre",
            "genres",
            "gameGenres"
        ],

        sidebarGameMode: [
            "gameMode",
            "gameModes",
            "mode"
        ],

        sidebarPerspective: [
            "gamePerspective",
            "perspective",
            "cameraPerspective",
            "viewPerspective"
        ],

        sidebarAgeRating: [
            "ageRating",
            "gameRating",
            "rating",
            "contentRating"
        ],


        /* =============================================
           DEVELOPMENT DETAILS
        ============================================= */

        sidebarProjectType: [
            "projectType",
            "type",
            "developmentType"
        ],

        sidebarDevelopmentRole: [
            "role",
            "developerRole",
            "developmentRole",
            "teamRole",
            "position"
        ],

        sidebarTeamSize: [
            "teamSize",
            "numberOfDevelopers",
            "teamMembers",
            "developmentTeamSize"
        ],

        sidebarBuild: [
            "build",
            "buildVersion",
            "version",
            "gameBuild",
            "currentBuild"
        ],

        sidebarLastUpdated: [
            "lastUpdated",
            "updatedAt",
            "lastModified",
            "modifiedDate",
            "lastUpdate",
            "dateUpdated"
        ]

    };


    /* =====================================================
       NORMALIZE FIELD NAMES
    ===================================================== */

    function normalizeKey(value) {

        return String(value)
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "");

    }


    /* =====================================================
       FORMAT VALUES
    ===================================================== */

    function formatValue(value) {

        if (
            value === undefined ||
            value === null ||
            value === ""
        ) {
            return null;
        }

        if (Array.isArray(value)) {

            const values = value
                .map(formatValue)
                .filter(Boolean);

            return values.length
                ? values.join(", ")
                : null;

        }

        if (typeof value === "object") {

            const possibleValues = [
                "name",
                "title",
                "label",
                "value",
                "version",
                "platform",
                "language",
                "rating"
            ];

            for (const key of possibleValues) {

                if (
                    value[key] !== undefined &&
                    value[key] !== null &&
                    value[key] !== ""
                ) {

                    return formatValue(value[key]);

                }

            }

            return null;

        }

        return String(value);

    }


    /* =====================================================
       FIND INFORMATION INSIDE PROJECT JSON
    ===================================================== */

    function findProjectValue(project, possibleKeys) {

        if (
            !project ||
            typeof project !== "object"
        ) {
            return null;
        }

        const acceptedKeys =
            possibleKeys.map(normalizeKey);

        function searchObject(object) {

            if (
                !object ||
                typeof object !== "object"
            ) {
                return null;
            }

            if (Array.isArray(object)) {

                for (const item of object) {

                    const result =
                        searchObject(item);

                    if (result !== null) {
                        return result;
                    }

                }

                return null;

            }


            /* =====================================
               CHECK CURRENT OBJECT
            ===================================== */

            for (const [key, value] of Object.entries(object)) {

                if (
                    acceptedKeys.includes(
                        normalizeKey(key)
                    )
                ) {

                    const formatted =
                        formatValue(value);

                    if (formatted !== null) {
                        return formatted;
                    }

                }

            }


            /* =====================================
               SEARCH NESTED OBJECTS
            ===================================== */

            for (const value of Object.values(object)) {

                if (
                    value &&
                    typeof value === "object"
                ) {

                    const result =
                        searchObject(value);

                    if (result !== null) {
                        return result;

                    }

                }

            }

            return null;

        }

        return searchObject(project);

    }


    /* =====================================================
       GET PROJECT JSON
    ===================================================== */

    function getProjectJSON() {

        const information =
            window.ProjectInformationLoader?.get() ||
            window.SelectedProjectInformation;

        if (
            !information ||
            information.success !== true
        ) {
            return null;
        }

        const project =
            information.projectJSON;

        if (
            !project ||
            typeof project !== "object" ||
            Array.isArray(project)
        ) {
            return null;
        }

        return project;

    }


    /* =====================================================
       DISPLAY ALL SIDEBAR INFORMATION
    ===================================================== */

    function displayGameInformation() {

        const project =
            getProjectJSON();

        if (!project) {

            console.warn(
                "Game sidebar: Project JSON was not available."
            );

            return false;

        }

        let fieldsUpdated = 0;

        for (
            const [elementID, possibleKeys]
            of Object.entries(INFORMATION_FIELDS)
        ) {

            const element =
                document.getElementById(elementID);

            if (!element) {
                continue;
            }

            const value =
                findProjectValue(
                    project,
                    possibleKeys
                );

            element.textContent =
                value || "NA";

            fieldsUpdated++;

        }


        /* =====================================
           LOAD COMPLETE
        ===================================== */

        console.log(
            "Game sidebar information loaded successfully.",
            {
                fieldsUpdated: fieldsUpdated
            }
        );

        return true;

    }


    /* =====================================================
       INITIAL DISPLAY
    ===================================================== */

    displayGameInformation();


    /* =====================================================
       SUPPORT DYNAMICALLY LOADED SIDEBAR HTML
    ===================================================== */

    document.addEventListener(
        "gameSidebarLoaded",
        displayGameInformation
    );


    /* =====================================================
       PUBLIC DISPLAY ACCESS
    ===================================================== */

    window.GameSidebarInformation = Object.freeze({

        display: displayGameInformation,

        refresh: displayGameInformation

    });

});
