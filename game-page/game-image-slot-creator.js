
"use strict";

/* =========================================================
   GAME IMAGE SLOT CREATOR
   ES MODULE

   PURPOSE:
   01. Create screenshot slots.
   02. Create a slot when a description OR image path exists.
   03. Skip entries with neither description nor image path.
   04. Preserve the original screenshot JSON entry.
   05. Preserve original and resolved image paths.
   06. Display EMPTY SLOT inside newly created slots.
   07. Display the image path and JSON folder information.
========================================================= */

export function createImageSlots({
    project,
    entries,
    gallery,
    jsonFilePath,
    jsonFolderPath,
    settings
}) {
    if (!project || !gallery || !Array.isArray(entries)) {
        console.error(
            "[Image Slot Creator] Project, gallery, or entries missing."
        );
        return [];
    }

    injectStyles(settings);

    gallery.classList.add("project-image-slots-grid");
    gallery.dataset.imageSlotGrid = "true";
    gallery.dataset.jsonFilePath = jsonFilePath || "";
    gallery.dataset.jsonFolderPath = jsonFolderPath || "";

    // Remove previously created slots.
    gallery.replaceChildren();

    /* =====================================================
       FIND DESCRIPTION
    ===================================================== */

    function getDescription(entry) {
        if (!entry || typeof entry !== "object") {
            return "";
        }

        const values = [
            entry.description,
            entry.imageDescription,
            entry.caption
        ];

        const found = values.find(value =>
            typeof value === "string" &&
            value.trim() !== ""
        );

        return found ? found.trim() : "";
    }

    /* =====================================================
       FILTER SCREENSHOT ENTRIES

       DESCRIPTION + PATH = SLOT
       DESCRIPTION ONLY    = SLOT
       PATH ONLY           = SLOT
       NEITHER             = NO SLOT
    ===================================================== */

    const validEntries = entries.filter(information => {
        if (!information) {
            return false;
        }

        const description = getDescription(
            information.originalEntry
        );

        const hasDescription = description !== "";

        const hasImagePath =
            typeof information.resolvedPath === "string" &&
            information.resolvedPath.trim() !== "";

        return hasDescription || hasImagePath;
    });

    console.log(
        "[Image Slot Creator] Total screenshot entries:",
        entries.length
    );

    console.log(
        "[Image Slot Creator] Valid screenshot entries:",
        validEntries.length
    );

    console.log(
        "[Image Slot Creator] Skipped screenshot entries:",
        entries.length - validEntries.length
    );

    // Do not create empty placeholder slots.
    if (validEntries.length === 0) {
        console.log(
            "[Image Slot Creator] No descriptions or image paths found. No slots created."
        );

        return [];
    }

    /* =====================================================
       CREATE IMAGE SLOTS
    ===================================================== */

    validEntries.forEach((information, index) => {
        const slot = document.createElement("div");

        slot.className = "project-image-slot";

        slot.dataset.imageSlot = "true";
        slot.dataset.imageType = "screenshot";
        slot.dataset.imageIndex = String(index + 1);

        slot.dataset.imagePath =
            information.resolvedPath || "";

        slot.dataset.imageOriginalPath =
            information.originalPath || "";

        slot.dataset.imageLocation =
            information.location || "";

        slot.dataset.jsonFilePath =
            jsonFilePath || "";

        slot.dataset.jsonFolderPath =
            jsonFolderPath || "";

        slot.dataset.cardLoaded = "false";
        slot.dataset.slotEmpty = "true";

        // Preserve complete screenshot information.
        slot._projectImageInformation = {
            ...information,
            jsonFilePath,
            jsonFolderPath
        };

        // Preserve the exact original JSON entry.
        slot._projectImageData =
            information.originalEntry;

        /* =============================================
           EMPTY SLOT MESSAGE
        ============================================= */

        const emptyMessage = document.createElement("div");

        emptyMessage.className =
            "image-slot-empty-message";

        const emptyTitle = document.createElement("div");

        emptyTitle.className =
            "image-slot-empty-title";

        emptyTitle.textContent = "EMPTY SLOT";

        const pathLabel = document.createElement("div");

        pathLabel.className =
            "image-slot-json-folder";

        pathLabel.textContent =
            "IMAGE PATH: " +
            (
                information.resolvedPath ||
                "NO IMAGE PATH FOUND"
            );

        emptyMessage.append(
            emptyTitle,
            pathLabel
        );

        slot.appendChild(emptyMessage);

        // Insert slot into gallery.
        gallery.appendChild(slot);
    });

    /* =====================================================
       RETURN CREATED SLOTS
    ===================================================== */

    const createdSlots = Array.from(
        gallery.querySelectorAll(
            ":scope > .project-image-slot"
        )
    );

    console.log(
        "[Image Slot Creator] Created slots:",
        createdSlots.length
    );

    return createdSlots;
}

/* =========================================================
   SLOT STYLES
========================================================= */

function injectStyles(settings) {
    if (document.getElementById("static-image-slot-styles")) {
        return;
    }

    const style = document.createElement("style");

    style.id = "static-image-slot-styles";

    style.textContent = `
        .project-image-slots-grid {
            display: grid !important;
            grid-template-columns: repeat(
                ${settings.GRID_COLUMNS},
                minmax(0, 1fr)
            );
            grid-auto-rows: minmax(
                ${settings.MINIMUM_SLOT_HEIGHT}px,
                auto
            );
            gap: ${settings.GRID_GAP}px;
            width: 100%;
            min-width: 0;
            height: auto !important;
            min-height: 0;
            max-height: none !important;
            align-items: stretch;
            box-sizing: border-box;
            overflow: visible !important;
        }

        .project-image-slot {
            display: flex !important;
            position: relative !important;
            flex-direction: column;
            width: 100% !important;
            height: auto !important;
            min-height: ${settings.MINIMUM_SLOT_HEIGHT}px !important;
            max-height: none !important;
            min-width: 0;
            align-items: stretch !important;
            justify-content: flex-start !important;
            box-sizing: border-box;
            overflow: visible !important;
            margin: 0;
            padding: 0;
            background: #181818;
            border: 2px dashed #555;
            border-radius: 8px;
        }

        .project-image-slot > .screenshot-card {
            position: relative !important;
            display: block !important;
            flex: 1 1 auto;
            width: 100% !important;
            height: auto !important;
            min-height: ${settings.MINIMUM_SLOT_HEIGHT}px !important;
            max-height: none !important;
            min-width: 0;
            overflow: visible !important;
            box-sizing: border-box;
        }

        .image-slot-empty-message {
            position: absolute;
            inset: 0;
            z-index: 5;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 16px;
            padding: 18px;
            box-sizing: border-box;
            color: #aaa;
            text-align: center;
            pointer-events: none;
        }

        .image-slot-empty-title {
            font-size: 18px;
            font-weight: 700;
            letter-spacing: 2px;
            color: #aaa;
            overflow-wrap: anywhere;
        }

        .image-slot-json-folder {
            width: 100%;
            max-height: 150px;
            overflow-y: auto;
            overflow-wrap: anywhere;
            word-break: break-word;
            font-size: 12px;
            font-weight: 500;
            line-height: 1.6;
            color: #fff;
            background: rgba(0, 0, 0, .45);
            padding: 10px;
            border-radius: 5px;
            box-sizing: border-box;
        }

        .project-image-slot[data-slot-empty="false"] {
            border: 1px solid #444;
            height: auto !important;
            max-height: none !important;
            overflow: visible !important;
        }

        .project-image-slot[data-slot-empty="false"]
        .image-slot-empty-message {
            display: none !important;
        }

        .project-image-slot .screenshot-image-container {
            display: block !important;
            position: relative !important;
            width: 100% !important;
            height: auto !important;
            min-height: ${settings.MINIMUM_SLOT_HEIGHT}px !important;
            max-height: none !important;
            overflow: visible !important;
            box-sizing: border-box;
        }

        .project-image-slot .photo-information-output {
            display: block !important;
            width: 100% !important;
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            overflow: visible !important;
            white-space: pre-wrap !important;
            overflow-wrap: anywhere !important;
            word-break: break-word !important;
            box-sizing: border-box !important;
            margin: 0 !important;
        }

        @media (max-width: 900px) {
            .project-image-slots-grid {
                grid-template-columns: repeat(
                    2,
                    minmax(0, 1fr)
                );
            }
        }

        @media (max-width: 550px) {
            .project-image-slots-grid {
                grid-template-columns: 1fr;
            }
        }
    `;

    document.head.appendChild(style);
}
