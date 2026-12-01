
"use strict";

(() => {

    const S = window.ProjectSystem;

    if (!S) {
        throw new Error("Load project config first.");
    }

    /* =====================================================
       01. FIND ORIGINAL IMAGE
    ===================================================== */

    function findOriginal(record) {

        if (!record) return null;

        if (S.isFile(record)) return record;

        if (S.isFile(record.file)) return record.file;

        const root = S.container();

        if (!root) return null;

        const inputs = Array.from(
            root.querySelectorAll('input[type="file"]')
        );

        let matches = [];

        for (const input of inputs) {

            if (record.inputId && input.id !== record.inputId) {
                continue;
            }

            if (record.inputName && input.name !== record.inputName) {
                continue;
            }

            for (const file of Array.from(input.files || [])) {

                if (record.name && file.name !== record.name) {
                    continue;
                }

                if (
                    typeof record.size === "number" &&
                    file.size !== record.size
                ) {
                    continue;
                }

                if (
                    typeof record.lastModified === "number" &&
                    file.lastModified !== record.lastModified
                ) {
                    continue;
                }

                matches.push(file);

            }
        }

        if (matches.length === 1) {
            return matches[0];
        }

        if (record.name) {

            const fallback = [];

            for (const input of inputs) {

                for (const file of Array.from(input.files || [])) {

                    if (
                        file.name === record.name &&
                        (
                            typeof record.size !== "number" ||
                            file.size === record.size
                        )
                    ) {
                        fallback.push(file);
                    }

                }
            }

            if (fallback.length === 1) {
                return fallback[0];
            }

        }

        return null;
    }

    /* =====================================================
       02. IMAGE CATEGORY
    ===================================================== */

    function folder(record) {

        const info = [
            record.inputId,
            record.inputName,
            record.path,
            record.folder,
            record.category
        ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();

        const categories = [
            ["cover", "cover images"],
            ["screenshot", "screenshots"],
            ["gameplay", "gameplay"],
            ["environment", "environment"],
            ["character", "character"],
            ["technical", "technical"],
            ["interface", "ui"],
            ["ui", "ui"]
        ];

        for (const [key, name] of categories) {

            if (info.includes(key)) {
                return name;
            }

        }

        return "extra";
    }

    /* =====================================================
       03. IMAGE EXTENSION
    ===================================================== */

    function getExtension(record, file) {

        const name =
            record?.name ||
            file?.name ||
            "";

        return (
            S.extension(name) ||
            S.mimeExtension(record?.type || file?.type) ||
            ".png"
        );
    }

    /* =====================================================
       04. CREATE EMPTY IMAGE PLACEHOLDER

       Creates a zero-byte file.

       The file is uploaded to GitHub using the normal
       image upload process.

       GitHub creates the folder automatically.
    ===================================================== */

    function createPlaceholder(filename) {

        const extension = (
            filename.split(".").pop() || "png"
        ).toLowerCase();

        const mimeTypes = {
            png: "image/png",
            jpg: "image/jpeg",
            jpeg: "image/jpeg",
            webp: "image/webp",
            gif: "image/gif",
            bmp: "image/bmp",
            svg: "image/svg+xml"
        };

        return new File(
            [],
            filename,
            {
                type: mimeTypes[extension] || "application/octet-stream"
            }
        );

    }

    /* =====================================================
       05. GENERATE UNIQUE IMAGE PATH
    ===================================================== */

    function generatePath(
        record,
        file,
        category,
        count,
        used
    ) {

        const ext = getExtension(record, file);

        const originalName =
            record?.name ||
            file?.name ||
            "";

        let imageFilename;

        if (category === "cover images") {

            imageFilename = `cover_${count}${ext}`;

        } else if (category === "screenshots") {

            imageFilename =
                `screenshot_${String(count).padStart(2, "0")}${ext}`;

        } else if (originalName) {

            imageFilename =
                S.safeName(originalName).replace(/\.[^.]+$/, "") +
                ext;

        } else {

            imageFilename =
                `${category.replace(/\s+/g, "_")}_${count}${ext}`;

        }

        let path = `images/${category}/${imageFilename}`;

        let duplicate = 2;

        while (used.has(path.toLowerCase())) {

            const base =
                imageFilename.slice(0, -ext.length);

            imageFilename =
                `${base}_${duplicate++}${ext}`;

            path = `images/${category}/${imageFilename}`;

        }

        used.add(path.toLowerCase());

        return {
            filename: imageFilename,
            path,
            extension: ext
        };

    }

    /* =====================================================
       06. ADD IMAGE

       Every image receives a file.

       Original available:
       - Uses original File.

       Original unavailable:
       - Creates empty placeholder File.
    ===================================================== */

    function addImage(
        result,
        used,
        counts,
        record,
        file,
        category
    ) {

        counts[category] =
            (counts[category] || 0) + 1;

        const count = counts[category];

        const generated = generatePath(
            record,
            file,
            category,
            count,
            used
        );

        const missing = !file;

        const actualFile = file || createPlaceholder(
            generated.filename
        );

        const item = {

            id: record.id ?? null,

            name:
                record.name ||
                file?.name ||
                generated.filename,

            title: record.title || "",

            tags: record.tags || "",

            description: record.description || "",

            file: actualFile,

            originalFile: file || null,

            missing,

            placeholder: missing,

            folder: category,

            filename: generated.filename,

            path: generated.path,

            type: actualFile.type,

            size: actualFile.size,

            lastModified: actualFile.lastModified,

            record

        };

        result.push(item);

        console.log(
            missing
                ? "[PROJECT IMAGES] EMPTY PLACEHOLDER CREATED:"
                : "[PROJECT IMAGES] ORIGINAL IMAGE FOUND:",
            item.path
        );

        return item;
    }

    /* =====================================================
       07. COLLECT SECTION 03

       COVER:
       ProjectImageSection.getData().cover

       SCREENSHOTS:
       ProjectImageSection.getData().screenshots

       SCREENSHOT INFORMATION:
       - File
       - Title
       - Tags
       - Description
       - ID
    ===================================================== */

    function collectSection03(
        result,
        used,
        counts,
        processedFiles
    ) {

        const section = window.ProjectImageSection;

        if (
            !section ||
            typeof section.getData !== "function"
        ) {

            console.warn(
                "[PROJECT IMAGES] Section 03 API not found."
            );

            return;

        }

        const data = section.getData();

        if (!data) return;

        /* COVER IMAGE */

        if (data.cover) {

            const coverFile = S.isFile(data.cover)
                ? data.cover
                : findOriginal({
                    name: data.cover.name,
                    inputId: "projectImage"
                });

            const item = addImage(
                result,
                used,
                counts,
                {
                    name: data.cover.name || "cover.png",
                    inputId: "projectImage",
                    inputName: "projectImage",
                    category: "cover images",
                    title: "Project Cover"
                },
                coverFile,
                "cover images"
            );

            if (coverFile) {
                processedFiles.add(coverFile);
            }

        }

        /* SCREENSHOTS */

        for (const screenshot of data.screenshots || []) {

            if (!screenshot) continue;

            const screenshotFile =
                S.isFile(screenshot.file)
                    ? screenshot.file
                    : findOriginal({
                        name: screenshot.file?.name,
                        inputId: "screenshots"
                    });

            const item = addImage(
                result,
                used,
                counts,
                {
                    id: screenshot.id,

                    name:
                        screenshot.file?.name ||
                        `screenshot_${screenshot.id || counts.screenshots + 1}.png`,

                    inputId: "screenshots",

                    inputName: "screenshots",

                    category: "screenshots",

                    title: screenshot.title,

                    tags: screenshot.tags,

                    description: screenshot.description

                },
                screenshotFile,
                "screenshots"
            );

            if (screenshotFile) {
                processedFiles.add(screenshotFile);
            }

        }

    }

    /* =====================================================
       08. COLLECT OTHER IMAGE RECORDS
    ===================================================== */

    function collectOtherImages(
        records,
        result,
        used,
        counts,
        processedFiles
    ) {

        for (const record of records) {

            if (!record) continue;

            const file = findOriginal(record);

            /* Prevent duplicate original File objects. */

            if (file && processedFiles.has(file)) {
                continue;
            }

            const category = folder(record);

            const item = addImage(
                result,
                used,
                counts,
                record,
                file,
                category
            );

            if (file) {
                processedFiles.add(file);
            }

        }

    }

    /* =====================================================
       09. COLLECT ALL PROJECT IMAGES

       No missing image is skipped.

       All collected records receive:
       - A folder
       - A filename
       - A path
       - A real or placeholder File
    ===================================================== */

    function collect(collected, report) {

        const result = [];

        const used = new Set();

        const processedFiles = new Set();

        const counts = {
            "cover images": 0,
            screenshots: 0,
            gameplay: 0,
            environment: 0,
            character: 0,
            technical: 0,
            ui: 0,
            extra: 0
        };

        /* SECTION 03 FIRST */

        collectSection03(
            result,
            used,
            counts,
            processedFiles
        );

        /* OTHER COLLECTED IMAGE RECORDS */

        const records =
            collected?.images?.files || [];

        collectOtherImages(
            records,
            result,
            used,
            counts,
            processedFiles
        );

        /* REPORT */

        if (!report.totals) {
            report.totals = {};
        }

        const found = result.filter(
            item => !item.missing
        ).length;

        const missing = result.filter(
            item => item.missing
        ).length;

        report.totals.imagesFound = found;

        report.totals.imagesCollected = result.length;

        report.totals.missingImages = missing;

        report.totals.imagesSaved = 0;

        report.totals.imagePlaceholders = missing;

        /* DEBUG */

        console.log(
            "========================================"
        );

        console.log(
            "[PROJECT IMAGES] COLLECTION COMPLETE"
        );

        console.log("Original images found:", found);

        console.log("Missing originals:", missing);

        console.log("Total image files:", result.length);

        console.table(
            result.map(item => ({
                id: item.id,
                name: item.name,
                title: item.title,
                folder: item.folder,
                path: item.path,
                originalFound: !item.missing,
                placeholder: item.placeholder,
                size: item.size
            }))
        );

        console.log(
            "========================================"
        );

        return result;

    }

    /* =====================================================
       10. BUILD PROJECT IMAGES JSON

       Keeps every image path.
    ===================================================== */

    function buildProjectImages(uploaded) {

        const output = {

            cover: "",

            screenshots: [],

            gameplay: [],

            environment: [],

            character: [],

            ui: [],

            technical: [],

            extra: []

        };

        for (const item of uploaded) {

            if (!item.path) continue;

            switch (item.folder) {

                case "cover images":

                    if (!output.cover) {
                        output.cover = item.path;
                    }

                    break;

                case "screenshots":

                    output.screenshots.push(item.path);

                    break;

                case "gameplay":

                    output.gameplay.push(item.path);

                    break;

                case "environment":

                    output.environment.push(item.path);

                    break;

                case "character":

                    output.character.push(item.path);

                    break;

                case "ui":

                    output.ui.push(item.path);

                    break;

                case "technical":

                    output.technical.push(item.path);

                    break;

                default:

                    output.extra.push(item.path);

                    break;

            }

        }

        return output;

    }

    /* =====================================================
       11. BUILD IMAGE METADATA

       Preserves the information for every image.
    ===================================================== */

    function buildImageMetadata(uploaded) {

        return uploaded.map(item => ({

            id: item.id,

            name: item.name,

            title: item.title,

            tags: item.tags,

            description: item.description,

            folder: item.folder,

            filename: item.filename,

            path: item.path,

            missing: item.missing,

            placeholder: item.placeholder,

            size: item.size,

            type: item.type

        }));

    }

    /* =====================================================
       12. PREPARE IMAGE FOR GITHUB

       Returns the actual bytes.

       Empty placeholders return zero bytes.
    ===================================================== */

    async function prepareUpload(item) {

        if (!item || !item.path) {

            throw new Error(
                "IMAGE SAVE ERROR: Image path is missing."
            );

        }

        if (!item.file) {

            item.file = createPlaceholder(
                item.filename
            );

            item.missing = true;

            item.placeholder = true;

        }

        const buffer = await item.file.arrayBuffer();

        return {

            path: item.path,

            filename: item.filename,

            folder: item.folder,

            bytes: new Uint8Array(buffer),

            missing: item.missing,

            placeholder: item.placeholder,

            size: buffer.byteLength

        };

    }

    /* =====================================================
       13. REGISTER IMAGE SYSTEM
    ===================================================== */

    S.images = {

        findOriginal,

        folder,

        createPlaceholder,

        collect,

        buildProjectImages,

        buildImageMetadata,

        prepareUpload

    };

    console.log(
        "[PROJECT IMAGES] FULL IMAGE SYSTEM READY."
    );

})();
