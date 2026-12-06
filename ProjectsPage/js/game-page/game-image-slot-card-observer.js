"use strict";

/* =========================================================
   GAME IMAGE SLOT CARD OBSERVER
   ES MODULE: hides EMPTY SLOT after a .screenshot-card
   is inserted and keeps slot state synchronized.
========================================================= */

export function observeImageSlots(gallery) {
    if (!gallery) return null;

    function updateSlot(slot) {
        if (!slot?.classList?.contains("project-image-slot")) return;

        const hasCard = Boolean(slot.querySelector(".screenshot-card"));
        slot.dataset.cardLoaded = hasCard ? "true" : "false";
        slot.dataset.slotEmpty = hasCard ? "false" : "true";
    }

    const observer = new MutationObserver(mutations => {
        const affected = new Set();

        for (const mutation of mutations) {
            let slot = mutation.target;

            if (slot.nodeType === Node.TEXT_NODE) {
                slot = slot.parentElement;
            }

            if (slot && !slot.classList.contains("project-image-slot")) {
                slot = slot.closest(".project-image-slot");
            }

            if (slot) affected.add(slot);

            mutation.addedNodes.forEach(node => {
                if (node.nodeType !== Node.ELEMENT_NODE) return;

                const parentSlot = node.closest(".project-image-slot");
                if (parentSlot) affected.add(parentSlot);
            });
        }

        affected.forEach(updateSlot);
    });

    gallery.querySelectorAll(".project-image-slot").forEach(slot => {
        observer.observe(slot, {
            childList: true,
            subtree: true
        });
        updateSlot(slot);
    });

    return observer;
}
