
"use strict";

/* =========================================
   01. EDIT TEXT TOGGLE
========================================= */

function initializeEditTextToggle() {

    const editTextButton = document.getElementById(
        "toolbarEditTextButton"
    );

    if (!editTextButton) {
        console.error("[EDIT TEXT] Button not found.");
        return;
    }

    let editingEnabled = false;

    editTextButton.disabled = false;

    editTextButton.textContent = "Edit Text: OFF";

    editTextButton.setAttribute(
        "aria-pressed",
        "false"
    );

    editTextButton.addEventListener("click", function () {

        editingEnabled = !editingEnabled;

        editTextButton.textContent = editingEnabled
            ? "Edit Text: ON"
            : "Edit Text: OFF";

        editTextButton.setAttribute(
            "aria-pressed",
            String(editingEnabled)
        );

        console.log(
            "[EDIT TEXT]",
            editingEnabled ? "ON" : "OFF"
        );

    });

}


/* =========================================
   02. INITIALIZE
========================================= */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeEditTextToggle,
        { once: true }
    );

} else {

    initializeEditTextToggle();

}
