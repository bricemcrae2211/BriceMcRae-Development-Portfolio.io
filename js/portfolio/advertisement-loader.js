
"use strict";

/*
==================================================
BRICE MCRAE PORTFOLIO
ADVERTISEMENT LOADER
==================================================
*/

(function () {

    /* ==============================================
       01. CONFIGURATION
    ============================================== */

    const TEMPLATE_FOLDER = "advertisements";

    const TEMPLATE_FILENAME =
        "advertisement-template.html";

    const MAX_SEARCH_LEVELS = 12;


    /* ==============================================
       02. GET CURRENT PAGE LOCATION
    ============================================== */

    const pageURL = new URL(
        window.location.href
    );

    const pageDirectory = new URL(
        ".",
        pageURL
    );


    /* ==============================================
       03. FIND ADVERTISEMENT TEMPLATE
    ============================================== */

    async function findAdvertisementTemplate() {

        let searchDirectory = new URL(
            pageDirectory.href
        );

        const checkedLocations = [];

        for (
            let level = 0;
            level < MAX_SEARCH_LEVELS;
            level++
        ) {

            const candidateURL = new URL(
                TEMPLATE_FOLDER +
                "/" +
                TEMPLATE_FILENAME,
                searchDirectory
            );

            checkedLocations.push(
                candidateURL.href
            );

            console.log(
                "[ADVERTISEMENT SEARCH] Checking:",
                candidateURL.href
            );


            try {

                const response = await fetch(
                    candidateURL.href,
                    {
                        method: "GET",
                        cache: "no-store"
                    }
                );

                if (response.ok) {

                    const html = await response.text();

                    if (!html.trim()) {

                        throw new Error(
                            "Template file is empty: " +
                            candidateURL.href
                        );

                    }

                    return {
                        url: candidateURL,
                        html: html
                    };

                }

            } catch (error) {

                if (
                    error.message.startsWith(
                        "Template file is empty:"
                    )
                ) {
                    throw error;
                }

                console.warn(
                    "[ADVERTISEMENT SEARCH] Request failed:",
                    candidateURL.href,
                    error
                );

            }


            /* ======================================
               04. MOVE ONE DIRECTORY UP
            ====================================== */

            const parentDirectory = new URL(
                "../",
                searchDirectory
            );

            if (
                parentDirectory.href ===
                searchDirectory.href
            ) {
                break;
            }

            searchDirectory = parentDirectory;

        }


        throw new Error(
            "Could not locate " +
            TEMPLATE_FILENAME +
            ". Searched these locations:\n" +
            checkedLocations.join("\n")
        );

    }


    /* ==============================================
       05. START ADVERTISEMENT LOADER
    ============================================== */

    async function startAdvertisementLoader() {

        console.log(
            "======================================"
        );

        console.log(
            "[ADVERTISEMENT] LOADER STARTED"
        );

        console.log(
            "[ADVERTISEMENT] Current page:",
            pageURL.href
        );


        /* ==========================================
           06. FIND ADVERTISEMENT SLOTS
        ========================================== */

        const advertisementSlots =
            document.querySelectorAll(
                ".advertisement-slot"
            );

        if (!advertisementSlots.length) {

            console.error(
                "[ADVERTISEMENT ERROR] No advertisement slots found."
            );

            return;

        }


        console.log(
            "[ADVERTISEMENT] Slots found:",
            advertisementSlots.length
        );


        /* ==========================================
           07. SHOW LOADING STATUS
        ========================================== */

        advertisementSlots.forEach(function (slot) {

            slot.textContent =
                "Loading advertisement...";

            slot.dataset.adStatus = "loading";

        });


        try {

            /* ======================================
               08. FIND TEMPLATE
            ====================================== */

            const template =
                await findAdvertisementTemplate();


            console.log(
                "[ADVERTISEMENT] Template found:",
                template.url.href
            );


            /* ======================================
               09. PARSE TEMPLATE
            ====================================== */

            const parser = new DOMParser();

            const parsedHTML =
                parser.parseFromString(
                    template.html,
                    "text/html"
                );


            const advertisementDesign =
                parsedHTML.querySelector(
                    ".ad-box"
                );


            if (!advertisementDesign) {

                throw new Error(
                    "Template was found, but it does not contain an .ad-box element."
                );

            }


            /* ======================================
               10. LOAD ALL ADVERTISEMENT SLOTS
            ====================================== */

            let successfulSlots = 0;

            advertisementSlots.forEach(function (slot) {

                const clonedAdvertisement =
                    advertisementDesign.cloneNode(true);

                slot.replaceChildren(
                    clonedAdvertisement
                );

                slot.dataset.adStatus = "loaded";

                successfulSlots++;

                console.log(
                    "[ADVERTISEMENT SUCCESS] Loaded:",
                    slot.id
                );

            });


            /* ======================================
               11. SUCCESS REPORT
            ====================================== */

            console.log(
                "[ADVERTISEMENT SUCCESS]",
                successfulSlots,
                "of",
                advertisementSlots.length,
                "advertisement slots loaded."
            );

            console.log(
                "[ADVERTISEMENT] Template location:",
                template.url.href
            );

        } catch (error) {

            /* ======================================
               12. ERROR HANDLING
            ====================================== */

            console.error(
                "[ADVERTISEMENT FAILURE]",
                error
            );

            advertisementSlots.forEach(function (slot) {

                const errorBox =
                    document.createElement("div");

                errorBox.className =
                    "advertisement-error";

                const heading =
                    document.createElement("strong");

                heading.textContent =
                    "ADVERTISEMENT LOADING FAILED";

                const message =
                    document.createElement("p");

                message.textContent =
                    error.message;

                const slotInfo =
                    document.createElement("small");

                slotInfo.textContent =
                    "Slot: " +
                    (slot.id || "Unknown");

                errorBox.append(
                    heading,
                    message,
                    slotInfo
                );

                slot.replaceChildren(
                    errorBox
                );

                slot.dataset.adStatus = "error";

            });

        }

    }


    /* ==============================================
       13. HANDLE PAGE LOADING
    ============================================== */

    if (
        document.readyState === "loading"
    ) {

        document.addEventListener(
            "DOMContentLoaded",
            startAdvertisementLoader,
            { once: true }
        );

    } else {

        startAdvertisementLoader();

    }

})();
