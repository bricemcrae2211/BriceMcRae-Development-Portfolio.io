
"use strict";

/* =========================================
   ADMIN PASSWORD CONFIGURATION
========================================= */

const ADMIN_CONFIG = {

    owner: "bricemcrae2211",

    repository: "BriceMcRae-Development-Portfolio.io",

    branch: "main",

    passwordFile: "data/admin-password-encrypted.json",

    iterations: 310000

};

const ADMIN_API =
    `https://api.github.com/repos/${ADMIN_CONFIG.owner}/${ADMIN_CONFIG.repository}/contents/${ADMIN_CONFIG.passwordFile}?ref=${ADMIN_CONFIG.branch}`;

const ADMIN_FILE_URL =
    `https://github.com/${ADMIN_CONFIG.owner}/${ADMIN_CONFIG.repository}/blob/${ADMIN_CONFIG.branch}/${ADMIN_CONFIG.passwordFile}`;


/* =========================================
   LOAD SAVED ADMIN PASSWORD
========================================= */

async function loadSavedAdminPassword() {

    const response = await fetch(ADMIN_API, {

        headers: {

            Accept: "application/vnd.github+json",

            "X-GitHub-Api-Version": "2022-11-28"

        },

        cache: "no-store"

    });

    if (!response.ok) {

        throw new Error(
            `HTTP ${response.status}: ${response.status === 404
                ? "Admin password file was not found."
                : "Could not read admin password file."}`
        );

    }

    const file = await response.json();

    if (!file.content) {

        throw new Error("Password file contains no content.");

    }

    const binary = atob(
        file.content.replace(/\s/g, "")
    );

    const bytes = Uint8Array.from(
        binary,
        character => character.charCodeAt(0)
    );

    const data = JSON.parse(
        new TextDecoder().decode(bytes)
    );

    /* VALIDATE FILE */

    if (

        data.version !== 1 ||

        !data.password ||

        data.password.algorithm !== "PBKDF2-SHA256" ||

        data.password.iterations !== ADMIN_CONFIG.iterations ||

        !Array.isArray(data.password.salt) ||

        data.password.salt.length !== 16 ||

        !Array.isArray(data.password.hash) ||

        data.password.hash.length !== 32 ||

        !data.password.salt.every(
            value =>
                Number.isInteger(value) &&
                value >= 0 &&
                value <= 255
        ) ||

        !data.password.hash.every(
            value =>
                Number.isInteger(value) &&
                value >= 0 &&
                value <= 255
        )

    ) {

        throw new Error(
            "Invalid encrypted admin password file."
        );

    }

    return data.password;

}


/* =========================================
   HASH ENTERED PASSWORD
========================================= */

async function hashAdminPassword(password, salt) {

    const key = await crypto.subtle.importKey(

        "raw",

        new TextEncoder().encode(password),

        "PBKDF2",

        false,

        ["deriveBits"]

    );

    const result = await crypto.subtle.deriveBits(

        {

            name: "PBKDF2",

            salt: new Uint8Array(salt),

            iterations: ADMIN_CONFIG.iterations,

            hash: "SHA-256"

        },

        key,

        256

    );

    return new Uint8Array(result);

}


/* =========================================
   COMPARE PASSWORDS
========================================= */

function compareAdminPasswords(entered, saved) {

    if (entered.length !== saved.length) {

        return false;

    }

    let difference = 0;

    for (let i = 0; i < entered.length; i++) {

        difference |= entered[i] ^ saved[i];

    }

    return difference === 0;

}


/* =========================================
   VERIFY ADMIN SETUP PASSWORD
========================================= */

async function checkAdminSetupPassword(password) {

    const saved = await loadSavedAdminPassword();

    const enteredHash = await hashAdminPassword(

        password,

        saved.salt

    );

    const savedHash = new Uint8Array(saved.hash);

    return compareAdminPasswords(
        enteredHash,
        savedHash
    );

}


/* =========================================
   ADMIN SIGN UP BUTTON
========================================= */

document.addEventListener("DOMContentLoaded", function() {

    const form = document.getElementById(
        "adminSignUpForm"
    );

    const button = document.getElementById(
        "createAdminAccountButton"
    );

    const passwordInput = document.getElementById(
        "adminSetupPassword"
    );

    if (!form || !button || !passwordInput) {

        return;

    }

    let checking = false;


    /* =====================================
       PREVENT FORM SUBMISSION
    ====================================== */

    form.addEventListener("submit", function(event) {

        event.preventDefault();

        event.stopImmediatePropagation();

    }, true);


    /* =====================================
       CREATE ADMIN ACCOUNT BUTTON
    ====================================== */

    button.addEventListener("click", async function(event) {

        event.preventDefault();

        event.stopImmediatePropagation();

        event.stopPropagation();

        if (checking) {

            return;

        }


        /* =================================
           CHECK EMPTY PASSWORD
        ================================== */

        const password = passwordInput.value;

        if (!password.trim()) {

            alert(

                "ADMIN PASSWORD: FALSE\n\n" +

                "EMPTY: TRUE\n\n" +

                "No password was entered."

            );

            passwordInput.focus();

            return;

        }


        /* =================================
           VERIFY PASSWORD
        ================================== */

        checking = true;

        button.disabled = true;

        try {

            const correct = await checkAdminSetupPassword(
                password
            );


            /* =============================
               CORRECT PASSWORD
            ============================== */

            if (correct === true) {

                alert(

                    "ADMIN PASSWORD: TRUE\n\n" +

                    "EMPTY: FALSE\n\n" +

                    "The admin setup password is CORRECT."

                );

            }


            /* =============================
               INCORRECT PASSWORD
            ============================== */

            else {

                alert(

                    "ADMIN PASSWORD: FALSE\n\n" +

                    "EMPTY: FALSE\n\n" +

                    "The admin setup password is INCORRECT."

                );

                passwordInput.focus();

            }

        }


        /* =================================
           FILE OR GITHUB ERROR
        ================================== */

        catch (error) {

            alert(

                "ADMIN PASSWORD VERIFICATION FAILED!\n\n" +

                error.message +

                "\n\nGITHUB FILE PATH:\n\n" +

                ADMIN_FILE_URL

            );

        }


        /* =================================
           RESTORE BUTTON
        ================================== */

        finally {

            checking = false;

            button.disabled = false;

        }

    });

});
