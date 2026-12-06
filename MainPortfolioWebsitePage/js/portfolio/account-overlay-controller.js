
"use strict";

/* =========================================
   ACCOUNT OVERLAY CONTROLLER

   - Creates account iframe.
   - Opens when requested.
   - Closes when requested.
   - No header dependencies.
   - No account-status restrictions.
   - No third script.
========================================= */

(function () {

    const OVERLAY_ID = "accountOverlayFrame";

    const OVERLAY_URL =
        new URL(
            "../../Htmls/account/account-overlay.html",
            document.currentScript.src
        ).href;


    /* =====================================
       OPEN ACCOUNT WINDOW
    ===================================== */

    function open() {

        let frame =
            document.getElementById(OVERLAY_ID);

        if (!frame) {

            frame = document.createElement("iframe");

            frame.id = OVERLAY_ID;

            frame.title = "Account Window";

            frame.src = OVERLAY_URL;

            Object.assign(frame.style, {

                position: "fixed",
                inset: "0",
                width: "100vw",
                height: "100vh",
                border: "none",
                margin: "0",
                padding: "0",
                background: "transparent",
                zIndex: "2147483647",
                display: "block",
                visibility: "visible",
                pointerEvents: "auto"

            });

            document.body.appendChild(frame);

        } else {

            frame.style.display = "block";

        }

        document.body.style.overflow = "hidden";

        console.log(
            "[ACCOUNT OVERLAY] OPEN",
            OVERLAY_URL
        );

    }


    /* =====================================
       CLOSE ACCOUNT WINDOW
    ===================================== */

    function close() {

        const frame =
            document.getElementById(OVERLAY_ID);

        if (frame) {
            frame.remove();
        }

        document.body.style.overflow = "";

        console.log("[ACCOUNT OVERLAY] CLOSED");

    }


    /* =====================================
       LISTEN FOR OPEN / CLOSE
    ===================================== */

    document.addEventListener(
        "accountOverlayToggle",
        function () {

            if (window.ACCOUNT_OVERLAY_ENABLED === true) {

                open();

            } else {

                close();

            }

        }
    );


    /* =====================================
       PUBLIC CONTROLLER
    ===================================== */

    window.AccountOverlayController = {
        open: open,
        close: close
    };

})();
