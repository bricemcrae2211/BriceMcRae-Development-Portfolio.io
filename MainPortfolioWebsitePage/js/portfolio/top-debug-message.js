"use strict";

(function () {

    const messagePanel =
        document.getElementById("topDebugMessage");

    const messageText =
        document.getElementById("topDebugMessageText");

    const closeButton =
        document.getElementById("closeTopDebugMessage");

    if (!messagePanel || !messageText || !closeButton) {
        console.error(
            "[PORTFOLIO DEBUG] Required message elements are missing."
        );
        return;
    }

    function showTopDebugMessage(message) {
        messageText.textContent = String(message);
        messagePanel.hidden = false;
    }

    closeButton.addEventListener("click", function () {
        messagePanel.hidden = true;
    });

    window.showTopDebugMessage = showTopDebugMessage;

})();
