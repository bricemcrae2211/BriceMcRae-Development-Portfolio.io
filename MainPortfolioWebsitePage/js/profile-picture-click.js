
"use strict";

/* =====================================================
   ACCOUNT PROFILE PICTURE CLICK

   PURPOSE:
   01. Wait for the portfolio header to load.
   02. Find accountProfilePicture.
   03. Make the profile picture clickable.
   04. Navigate to the account page when clicked.

   DESTINATION:
   ../../../MyAccountPage/Myaccount.html
===================================================== */

(function () {

    /* =====================================
       CONFIGURATION
    ====================================== */

    const ACCOUNT_PAGE =
        "../../../MyAccountPage/Myaccount.html";

    const PROFILE_PICTURE_ID =
        "accountProfilePicture";


    /* =====================================
       INITIALIZE PROFILE PICTURE
    ====================================== */

    function initialize() {

        const profilePicture =
            document.getElementById(
                PROFILE_PICTURE_ID
            );

        if (!profilePicture) {

            console.error(
                "[ACCOUNT PROFILE] Profile picture not found."
            );

            return;

        }

        /* PREVENT DUPLICATE CLICK EVENTS */

        if (
            profilePicture.dataset.accountClickInitialized === "true"
        ) {
            return;
        }

        profilePicture.dataset.accountClickInitialized =
            "true";


        /* MAKE CLICKABLE */

        profilePicture.style.cursor = "pointer";

        profilePicture.setAttribute(
            "role",
            "button"
        );

        profilePicture.setAttribute(
            "tabindex",
            "0"
        );

        profilePicture.setAttribute(
            "aria-label",
            "Open account page"
        );


        /* CLICK EVENT */

        profilePicture.addEventListener(
            "click",
            function () {

                window.location.href = ACCOUNT_PAGE;

            }
        );


        /* KEYBOARD SUPPORT */

        profilePicture.addEventListener(
            "keydown",
            function (event) {

                if (
                    event.key === "Enter" ||
                    event.key === " "
                ) {

                    event.preventDefault();

                    window.location.href =
                        ACCOUNT_PAGE;

                }

            }
        );


        console.log(
            "[ACCOUNT PROFILE] Click navigation initialized."
        );

    }


    /* =====================================
       WAIT FOR HEADER
    ====================================== */

    document.addEventListener(
        "portfolioHeaderLoaded",
        initialize
    );


    /* =====================================
       SUPPORT ALREADY-LOADED HEADER
    ====================================== */

    if (
        document.getElementById(
            PROFILE_PICTURE_ID
        )
    ) {

        initialize();

    }


    /* =====================================
       SUPPORT NORMAL DOCUMENT LOADING
    ====================================== */

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialize,
            {
                once: true
            }
        );

    }

})();
