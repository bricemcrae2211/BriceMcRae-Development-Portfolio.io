"use strict";

(function () {

    const ACCOUNT_PAGE = "../../../MyAccountPage/Myaccount.html";

    function initialize() {

        const profilePicture =
            document.getElementById("accountProfilePicture");

        if (!profilePicture) {
            console.error(
                "Account profile picture was not found."
            );
            return;
        }

        profilePicture.style.cursor = "pointer";

        profilePicture.addEventListener("click", function () {

            window.location.href = ACCOUNT_PAGE;

        });

    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialize
        );

    } else {

        initialize();

    }

})();