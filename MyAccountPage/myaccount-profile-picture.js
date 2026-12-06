
"use strict";

/* =====================================================
   DEFAULT PROFILE PICTURE LOADER

   PURPOSE:

   01. Find the profile picture container.
   02. Load the default profile image.
   03. Resize the image to fit the container.
   04. Crop the image into a circle.
   05. Center the image.
   06. Handle image loading errors.
===================================================== */

(function () {


    /* =====================================================
       01. CONFIGURATION
    ===================================================== */

    const DEFAULT_PROFILE_PICTURE =
        "../account/default-images/default-profile.png";

    const IMAGE_CLASS =
        "default-profile-picture";

    const CONTAINER_CLASS =
        "profile-picture-container";


    /* =====================================================
       02. INITIALIZE PROFILE PICTURE
    ===================================================== */

    function initializeProfilePicture() {


        /* ---------------------------------------------
           FIND PROFILE PICTURE SLOT
        --------------------------------------------- */

        const profilePictureContainer =
            document.querySelector(
                "." + CONTAINER_CLASS
            );


        if (!profilePictureContainer) {

            console.error(
                "[PROFILE PICTURE] Profile picture container not found."
            );

            return;

        }


        /* =================================================
           03. CONFIGURE PROFILE PICTURE CONTAINER
        ================================================= */

        profilePictureContainer.replaceChildren();

        profilePictureContainer.classList.remove(
            "profile-picture-missing"
        );

        profilePictureContainer.style.display =
            "flex";

        profilePictureContainer.style.alignItems =
            "center";

        profilePictureContainer.style.justifyContent =
            "center";

        profilePictureContainer.style.width =
            "140px";

        profilePictureContainer.style.height =
            "140px";

        profilePictureContainer.style.minWidth =
            "140px";

        profilePictureContainer.style.minHeight =
            "140px";

        profilePictureContainer.style.overflow =
            "hidden";

        profilePictureContainer.style.borderRadius =
            "50%";

        profilePictureContainer.style.padding =
            "0";


        /* =================================================
           04. CREATE IMAGE ELEMENT
        ================================================= */

        const image =
            document.createElement("img");

        image.className =
            IMAGE_CLASS;

        image.alt =
            "Default Profile Picture";

        image.draggable =
            false;


        /* =================================================
           05. CONFIGURE IMAGE SIZE
        ================================================= */

        image.style.display =
            "block";

        image.style.width =
            "100%";

        image.style.height =
            "100%";

        image.style.minWidth =
            "100%";

        image.style.minHeight =
            "100%";

        image.style.maxWidth =
            "100%";

        image.style.maxHeight =
            "100%";

        image.style.objectFit =
            "cover";

        image.style.objectPosition =
            "center";

        image.style.borderRadius =
            "50%";

        image.style.margin =
            "0";

        image.style.padding =
            "0";


        /* =================================================
           06. IMAGE LOAD SUCCESS
        ================================================= */

        image.onload = function () {

            console.log(
                "[PROFILE PICTURE] Image loaded successfully."
            );

            console.log(
                "[PROFILE PICTURE] Image source:",
                image.currentSrc
            );

            console.log(
                "[PROFILE PICTURE] Natural width:",
                image.naturalWidth
            );

            console.log(
                "[PROFILE PICTURE] Natural height:",
                image.naturalHeight
            );

        };


        /* =================================================
           07. IMAGE LOAD FAILURE
        ================================================= */

        image.onerror = function () {

            console.error(
                "[PROFILE PICTURE] Failed to load image:",
                DEFAULT_PROFILE_PICTURE
            );

            image.remove();

            profilePictureContainer.replaceChildren();

            profilePictureContainer.textContent =
                "PROFILE IMAGE";

            profilePictureContainer.classList.add(
                "profile-picture-missing"
            );

        };


        /* =================================================
           08. APPEND IMAGE TO PROFILE SLOT
        ================================================= */

        profilePictureContainer.appendChild(
            image
        );


        /* =================================================
           09. LOAD DEFAULT PROFILE IMAGE
        ================================================= */

        image.src =
            DEFAULT_PROFILE_PICTURE;


        console.log(
            "[PROFILE PICTURE] Loading:",
            DEFAULT_PROFILE_PICTURE
        );


    }


    /* =====================================================
       10. DOCUMENT READY
    ===================================================== */

    if (
        document.readyState === "loading"
    ) {

        document.addEventListener(
            "DOMContentLoaded",
            initializeProfilePicture,
            { once: true }
        );

    } else {

        initializeProfilePicture();

    }


})();
