
"use strict";

(() => {
    const S = window.ProjectSystem;

    if (!S) {
        throw new Error("Load 01-project-config.js first.");
    }

    /* =====================================================
       HELPERS
    ===================================================== */

    function isImage(file) {
        const name = S.str(file?.name).toLowerCase();
        const type = S.str(file?.type).toLowerCase();

        return (
            type.startsWith("image/") ||
            /\.(png|jpe?g|gif|webp|bmp|svg|avif|tif|tiff)$/i.test(name)
        );
    }

    function fileIdentity(file) {
        if (!file) return "";

        return [
            file.name,
            file.size,
            file.lastModified,
            file.type
        ].join("|");
    }

    function getImageSource(el) {
        if (!el) return "";

        return (
            el.currentSrc ||
            el.src ||
            el.getAttribute("src") ||
            ""
        );
    }

    function getSectionData() {
        try {
            return window.ProjectImageSection?.getData?.() || {
                cover: null,
                screenshots: []
            };
        } catch (error) {
            console.error(
                "[IMAGE COLLECTOR] Could not read ProjectImageSection:",
                error
            );

            return {
                cover: null,
                screenshots: []
            };
        }
    }

    function findPreview(input, file) {
        const section =
            input.closest(".loaded-project-section") ||
            input.parentElement;

        if (!section) return "";

        const fileName = S.str(file?.name).toLowerCase();

        for (const el of section.querySelectorAll("img")) {
            const src = getImageSource(el);

            if (!src) continue;

            if (
                fileName &&
                src.toLowerCase().includes(fileName)
            ) {
                return src;
            }

            if (
                el.dataset.fileName &&
                el.dataset.fileName.toLowerCase() === fileName
            ) {
                return src;
            }
        }

        return "";
    }

    /* =====================================================
       FILE ENTRY BUILDER

       Uses the same file information structure for:
       - Cover image
       - Screenshots
       - Ordinary selected image inputs
    ===================================================== */

    function createFileEntry(file, options = {}) {
        if (!isImage(file)) return null;

        return {
            id: options.id || file.name,
            name: file.name,
            type: file.type || "Unknown",
            category: options.category || "image",
            size: file.size,
            sizeMB: +(file.size / 1048576).toFixed(2),
            lastModified: file.lastModified,
            lastModifiedDate: file.lastModified
                ? new Date(file.lastModified).toISOString()
                : null,
            inputId: options.inputId || "",
            inputName: options.inputName || "",
            accept: options.accept || "",
            path: options.path || "",
            preview: options.preview || "",
            title: options.title || "",
            tags: options.tags || "",
            description: options.description || "",
            file
        };
    }

    /* =====================================================
       PROJECT IMAGE SECTION FILES

       IMPORTANT:
       The Project Images section clears its screenshot
       input after uploading.

       Therefore, the ProjectImageSection API is the
       primary source for the cover and screenshots.
    ===================================================== */

    function collectSectionFiles() {
        const result = [];
        const data = getSectionData();

        /* COVER IMAGE */

        if (isImage(data.cover)) {
            const coverPreview =
                document.querySelector(
                    "#projectImagesSection #previewImage"
                );

            result.push(
                createFileEntry(data.cover, {
                    id: "projectCoverImage",
                    category: "cover",
                    inputId: "projectImage",
                    preview: getImageSource(coverPreview)
                })
            );
        }

        /* SCREENSHOTS */

        const screenshots = Array.isArray(data.screenshots)
            ? data.screenshots
            : [];

        screenshots.forEach((screenshot, index) => {
            if (!screenshot || !isImage(screenshot.file)) {
                return;
            }

            const card = document.querySelector(
                `#projectImagesSection [data-screenshot-id="${CSS.escape(String(screenshot.id))}"]`
            );

            const preview = card?.querySelector("img");

            result.push(
                createFileEntry(screenshot.file, {
                    id: `screenshot_${screenshot.id || index + 1}`,
                    category: "screenshot",
                    inputId: "screenshots",
                    preview: getImageSource(preview),
                    title: screenshot.title || "",
                    tags: screenshot.tags || "",
                    description: screenshot.description || ""
                })
            );
        });

        return result;
    }

    /* =====================================================
       ORDINARY FILE INPUT COLLECTION

       Avoids adding the same cover or screenshot files
       a second time.
    ===================================================== */

    function collectInputFiles(existingFiles = []) {
        const result = [];
        const seen = new Set(
            existingFiles
                .map(item => fileIdentity(item.file))
                .filter(Boolean)
        );

        const root = S.container();

        if (!root) return result;

        root.querySelectorAll('input[type="file"]').forEach(input => {
            Array.from(input.files || []).forEach((file, index) => {
                if (!isImage(file)) return;

                const identity = fileIdentity(file);

                if (!identity || seen.has(identity)) return;

                seen.add(identity);

                result.push(
                    createFileEntry(file, {
                        id: `${input.id || input.name || "image"}_${index + 1}`,
                        category: "image",
                        inputId: input.id || "",
                        inputName: input.name || "",
                        accept: input.accept || "",
                        preview: findPreview(input, file)
                    })
                );
            });
        });

        return result;
    }

    /* =====================================================
       FILE COLLECTION

       Combines the actual Project Images section data
       with any other selected image file inputs.
    ===================================================== */

    function collectFiles() {
        const sectionFiles = collectSectionFiles();

        const inputFiles = collectInputFiles(sectionFiles);

        return [
            ...sectionFiles,
            ...inputFiles
        ].filter(Boolean);
    }

    /* =====================================================
       PREVIEW COLLECTION

       Only collects the actual Project Images section.

       Does not collect unrelated images elsewhere in
       the Add Project form.
    ===================================================== */

    function collectPreviews() {
        const result = [];
        const seen = new Set();

        const section = document.querySelector(
            "#projectImagesSection"
        );

        if (!section) return result;

        const previewElements = [
            section.querySelector("#previewImage"),
            ...Array.from(
                section.querySelectorAll("#screenshotPreviews img")
            )
        ].filter(Boolean);

        previewElements.forEach((el, index) => {
            if (!el.isConnected) return;

            const src = getImageSource(el);

            if (!src || !src.trim()) return;

            if (seen.has(src)) return;

            seen.add(src);

            const screenshotCard = el.closest(
                ".screenshot-card"
            );

            const screenshotId =
                screenshotCard?.dataset.screenshotId || "";

            const screenshotData =
                getSectionData().screenshots || [];

            const screenshot = screenshotData.find(item =>
                String(item.id) === String(screenshotId)
            );

            const isCover = el.id === "previewImage";

            result.push({
                id: isCover
                    ? "projectCoverImage"
                    : `screenshot_${screenshotId || index + 1}`,

                name: isCover
                    ? "Project Cover Image"
                    : screenshot?.title ||
                      el.alt ||
                      `Screenshot ${index + 1}`,

                src,

                alt: el.alt || "",

                loaded: Boolean(
                    el.complete &&
                    el.naturalWidth > 0
                ),

                width: el.naturalWidth || 0,

                height: el.naturalHeight || 0,

                inputId: isCover
                    ? "projectImage"
                    : "screenshots",

                category: isCover
                    ? "cover"
                    : "screenshot",

                title: screenshot?.title || "",

                tags: screenshot?.tags || "",

                description: screenshot?.description || ""
            });
        });

        return result;
    }

    /* =====================================================
       MAIN COLLECT FUNCTION

       Preserves the original return structure.
    ===================================================== */

    function collect() {
        const files = collectFiles();
        const previews = collectPreviews();

        return {
            files,
            previews,
            total: files.length,
            previewTotal: previews.length
        };
    }

    /* =====================================================
       LIVE REFRESH
    ===================================================== */

    let refreshScheduled = false;
    let lastCollectionJSON = "";

    function refresh() {
        if (refreshScheduled) return;

        refreshScheduled = true;

        queueMicrotask(() => {
            refreshScheduled = false;

            const result = collect();

            window.ProjectImageCollection = result;

            const signature = JSON.stringify({
                total: result.total,
                previewTotal: result.previewTotal,

                files: result.files.map(item => ({
                    id: item.id,
                    name: item.name,
                    category: item.category,
                    title: item.title,
                    tags: item.tags,
                    description: item.description,
                    size: item.size,
                    lastModified: item.lastModified
                })),

                previews: result.previews.map(item => ({
                    id: item.id,
                    name: item.name,
                    src: item.src,
                    category: item.category,
                    title: item.title,
                    tags: item.tags,
                    description: item.description
                }))
            });

            if (signature === lastCollectionJSON) {
                return;
            }

            lastCollectionJSON = signature;

            document.dispatchEvent(
                new CustomEvent("projectImageCollectionUpdated", {
                    detail: result
                })
            );

            console.log(
                "[IMAGE COLLECTOR] Collection updated:",
                {
                    total: result.total,
                    previews: result.previewTotal,
                    cover: result.files.some(
                        item => item.category === "cover"
                    ),
                    screenshots: result.files.filter(
                        item => item.category === "screenshot"
                    ).length
                }
            );
        });
    }

    /* =====================================================
       LIVE EVENTS
    ===================================================== */

    document.addEventListener(
        "projectImagesUpdated",
        refresh
    );

    document.addEventListener(
        "projectImagesImported",
        refresh
    );

    document.addEventListener(
        "projectImageCollectionRequested",
        refresh
    );

    /* =====================================================
       LIVE FORM EVENTS

       Captures screenshot title, tags and description
       changes, including dynamically created cards.
    ===================================================== */

    const root = S.container();

    if (root) {
        root.addEventListener("input", event => {
            if (
                event.target.closest("#projectImagesSection")
            ) {
                refresh();
            }
        });

        root.addEventListener("change", event => {
            if (
                event.target.closest("#projectImagesSection")
            ) {
                refresh();
            }
        });

        root.addEventListener("click", event => {
            if (
                event.target.closest("#projectImagesSection")
            ) {
                queueMicrotask(refresh);
            }
        });
    }

    /* =====================================================
       DOM OBSERVER

       Detects:
       - Cover preview added or removed
       - Screenshot cards added or removed
       - Image source changes
    ===================================================== */

    let imageObserver = null;

    function startImageObserver() {
        const section = document.querySelector(
            "#projectImagesSection"
        );

        if (
            !section ||
            typeof MutationObserver === "undefined"
        ) {
            return;
        }

        if (imageObserver) {
            imageObserver.disconnect();
        }

        imageObserver = new MutationObserver(() => {
            refresh();
        });

        imageObserver.observe(section, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: [
                "src",
                "srcset",
                "alt",
                "title",
                "data-screenshot-id",
                "data-file-name",
                "data-category",
                "data-image-category",
                "data-input-id"
            ]
        });
    }

    /* =====================================================
       PUBLIC API
    ===================================================== */

    window.ProjectImageLoader = Object.freeze({
        collect,
        collectFiles,
        collectPreviews,
        collectSectionFiles,
        refresh
    });

    /* =====================================================
       INITIALIZATION
    ===================================================== */

    startImageObserver();

    refresh();

    console.log(
        "[IMAGE COLLECTOR] Initialized with ProjectImageSection live data."
    );

})();
