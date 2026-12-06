"use strict";

(function () {
    const CONFIG_FILENAME = "ads.json";
    const MINIMUM_ASPECT_RATIO = 1.05;
    const MAXIMUM_ASPECT_RATIO = 10;
    const MAXIMUM_AD_DIMENSIONS = {
        horizontal: { width: 1920, height: 1080 },
        vertical: { width: 1080, height: 1920 }
    };
    const SLOT_SELECTOR =
        ".advertisement-slot[data-ad-orientation], .side-ad .horizontal-ad-slot";

    function getRepositoryRootURL() {
        const script = Array.from(document.scripts).find(element => {
            if (!element.src) {
                return false;
            }

            try {
                return new URL(
                    element.src,
                    document.baseURI
                ).pathname.endsWith(
                    "/js/portfolio/advertisement-loader.js"
                );
            } catch {
                return false;
            }
        });

        if (!script) {
            throw new Error(
                "Could not locate advertisement-loader.js."
            );
        }

        return new URL(
            "../../",
            new URL(script.src, document.baseURI)
        );
    }

    function resolveWebURL(value, baseURL) {
        if (typeof value !== "string" || !value.trim()) {
            throw new Error("An ad image and link are required.");
        }

        const url = new URL(value.trim(), baseURL);

        if (url.protocol !== "http:" && url.protocol !== "https:") {
            throw new Error("Ad URLs must use HTTP or HTTPS.");
        }

        return url.href;
    }

    function resolveAdImageURL(value, advertisementFolderURL) {
        if (typeof value !== "string" || !value.trim()) {
            throw new Error("An ad image is required.");
        }

        const pathParts = value
            .trim()
            .replace(/\\/g, "/")
            .split("/");

        if (
            pathParts.length < 1 ||
            pathParts.length > 2 ||
            pathParts.some(part =>
                !part ||
                part === "." ||
                part === ".." ||
                /%2f|%5c/i.test(part)
            )
        ) {
            throw new Error(
                "Ad images must be in advertisements/ or one direct subfolder."
            );
        }

        return new URL(
            pathParts.map(encodeURIComponent).join("/"),
            advertisementFolderURL
        ).href;
    }

    function normalizeAd(ad, index, rootURL, advertisementFolderURL) {
        if (!ad || typeof ad !== "object" || Array.isArray(ad)) {
            console.warn(
                `[ADVERTISEMENT] Skipping invalid ad entry ${index + 1}.`
            );
            return null;
        }

        try {
            const orientation =
                ad.orientation === "horizontal" ||
                ad.orientation === "vertical"
                    ? ad.orientation
                    : null;

            if (ad.orientation && !orientation) {
                throw new Error(
                    "Ad orientation must be horizontal or vertical."
                );
            }

            return {
                id: String(ad.id || `ad-${index + 1}`),
                imageURL: resolveAdImageURL(
                    ad.image,
                    advertisementFolderURL
                ),
                linkURL: resolveWebURL(ad.link, rootURL),
                alt: String(ad.alt || "Advertisement"),
                caption: String(ad.caption || ad.alt || "Sponsored placement"),
                orientation
            };
        } catch (error) {
            console.warn(
                `[ADVERTISEMENT] Skipping invalid ad entry ${index + 1}:`,
                error.message
            );
            return null;
        }
    }

    function getImageDimensions(imageURL) {
        return new Promise(resolve => {
            const image = new Image();

            image.onload = function () {
                resolve({
                    width: image.naturalWidth,
                    height: image.naturalHeight
                });
            };

            image.onerror = function () {
                resolve(null);
            };

            image.src = imageURL;
        });
    }

    async function getAdsForOrientation(ads, orientation) {
        const results = await Promise.all(
            ads.map(async ad => {
                const dimensions = await getImageDimensions(ad.imageURL);

                if (!dimensions || !dimensions.width || !dimensions.height) {
                    console.error(
                        "[ADVERTISEMENT] Could not load ad image:",
                        ad.imageURL
                    );
                    return null;
                }

                if (dimensions.width === dimensions.height) {
                    console.warn(
                        "[ADVERTISEMENT] Skipping square ad image:",
                        ad.imageURL
                    );
                    return null;
                }

                const imageOrientation =
                    dimensions.width > dimensions.height
                        ? "horizontal"
                        : "vertical";
                const aspectRatio = imageOrientation === "horizontal"
                    ? dimensions.width / dimensions.height
                    : dimensions.height / dimensions.width;

                if (
                    aspectRatio < MINIMUM_ASPECT_RATIO ||
                    aspectRatio > MAXIMUM_ASPECT_RATIO
                ) {
                    console.warn(
                        `[ADVERTISEMENT] Skipping ${imageOrientation} ad with an invalid aspect ratio:`,
                        ad.imageURL
                    );
                    return null;
                }

                const maximum =
                    MAXIMUM_AD_DIMENSIONS[imageOrientation];

                if (
                    dimensions.width > maximum.width ||
                    dimensions.height > maximum.height
                ) {
                    console.warn(
                        `[ADVERTISEMENT] Skipping ${imageOrientation} ad larger than ${maximum.width} × ${maximum.height}:`,
                        ad.imageURL
                    );
                    return null;
                }

                if (
                    ad.orientation &&
                    ad.orientation !== imageOrientation
                ) {
                    console.warn(
                        "[ADVERTISEMENT] Skipping ad whose configured orientation does not match its image:",
                        ad.imageURL
                    );
                    return null;
                }

                return imageOrientation === orientation
                    ? { ...ad, orientation: imageOrientation }
                    : null;
            })
        );

        return results.filter(Boolean);
    }

    function shuffle(items) {
        const result = items.slice();

        for (let index = result.length - 1; index > 0; index--) {
            const swapIndex = Math.floor(Math.random() * (index + 1));
            [result[index], result[swapIndex]] =
                [result[swapIndex], result[index]];
        }

        return result;
    }

    function showMessage(slots, message, status) {
        slots.forEach(slot => {
            const orientation = getSlotOrientation(slot);
            const label = document.createElement("span");
            label.className = "ad-slot-label";
            label.textContent = "ADVERTISEMENT";

            const box = document.createElement("div");
            box.className = "ad-box ad-placeholder";
            box.textContent =
                status === "empty" ? "Not filled" : message;

            const caption = document.createElement("p");
            caption.className = "ad-caption";
            caption.textContent = status === "empty"
                ? `No ${orientation} ad is configured. Add one in the Ad Manager.`
                : `${orientation} advertisement placement`;

            slot.hidden = false;
            slot.dataset.adStatus = status;
            slot.replaceChildren(label, box, caption);
        });
    }

    function renderAd(slot, ad) {
        const link = document.createElement("a");
        link.className = "ad-link";
        link.href = ad.linkURL;
        link.setAttribute("aria-label", ad.alt);

        const image = document.createElement("img");
        image.className = "ad-image";
        image.src = ad.imageURL;
        image.alt = ad.alt;
        image.loading = "lazy";
        image.decoding = "async";

        link.appendChild(image);

        const label = document.createElement("span");
        label.className = "ad-slot-label";
        label.textContent = "ADVERTISEMENT";

        const box = document.createElement("div");
        box.className = "ad-box";
        box.appendChild(link);

        const caption = document.createElement("p");
        caption.className = "ad-caption";
        caption.textContent = ad.caption;
        caption.setAttribute("aria-hidden", "true");

        slot.hidden = false;
        slot.replaceChildren(label, box, caption);
        slot.dataset.adStatus = "loaded";
        slot.dataset.adId = ad.id;
    }

    function getSlotOrientation(slot) {
        if (
            slot.dataset.adOrientation === "horizontal" ||
            slot.dataset.adOrientation === "vertical"
        ) {
            return slot.dataset.adOrientation;
        }

        return "horizontal";
    }

    async function fillSlots(slots, ads, orientation) {
        if (!slots.length) {
            return;
        }

        const matchingAds =
            await getAdsForOrientation(ads, orientation);

        if (!matchingAds.length) {
            showMessage(
                slots,
                `No ${orientation} ads are configured yet.`,
                "empty"
            );
            return;
        }

        const randomizedAds = shuffle(matchingAds);

        slots.forEach((slot, index) => {
            renderAd(
                slot,
                randomizedAds[index % randomizedAds.length]
            );
        });
    }

    async function startAdvertisementLoader() {
        const slots = Array.from(
            document.querySelectorAll(SLOT_SELECTOR)
        );

        if (!slots.length) {
            return;
        }

        const slotGroups = {
            horizontal: [],
            vertical: []
        };

        slots.forEach(slot => {
            slot.hidden = true;
            slot.dataset.adStatus = "loading";
            slotGroups[getSlotOrientation(slot)].push(slot);
        });

        try {
            const rootURL = getRepositoryRootURL();
            const advertisementFolderURL = new URL(
                "advertisements/",
                rootURL
            );
            const configURL = new URL(
                CONFIG_FILENAME,
                advertisementFolderURL
            );
            const response = await fetch(configURL.href, {
                cache: "no-cache"
            });

            if (!response.ok) {
                throw new Error(
                    `Ad configuration request failed (${response.status}): ${configURL.href}`
                );
            }

            const config = await response.json();

            if (!config || !Array.isArray(config.ads)) {
                throw new Error(
                    "Ad configuration must contain an ads array."
                );
            }

            const ads = config.ads
                .map((ad, index) =>
                    normalizeAd(
                        ad,
                        index,
                        rootURL,
                        advertisementFolderURL
                    )
                )
                .filter(Boolean);

            await Promise.all([
                fillSlots(
                    slotGroups.horizontal,
                    ads,
                    "horizontal"
                ),
                fillSlots(
                    slotGroups.vertical,
                    ads,
                    "vertical"
                )
            ]);
        } catch (error) {
            console.error("[ADVERTISEMENT] Loading failed:", error);
            showMessage(
                slots,
                "Advertisements could not be loaded.",
                "error"
            );
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            startAdvertisementLoader,
            { once: true }
        );
    } else {
        startAdvertisementLoader();
    }

    window.addEventListener(
        "gameSectionsLoaded",
        startAdvertisementLoader
    );
})();
