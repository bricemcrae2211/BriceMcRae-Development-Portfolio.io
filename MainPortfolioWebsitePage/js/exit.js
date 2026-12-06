
"use strict";

document.addEventListener("DOMContentLoaded", () => {

    const closeButton = document.getElementById("closeAccount");

    if (!closeButton) return;

    closeButton.addEventListener("click", () => {

        // Remove the entire account overlay from the parent page.
        window.parent.postMessage("closeAccount", "*");

    });

});
