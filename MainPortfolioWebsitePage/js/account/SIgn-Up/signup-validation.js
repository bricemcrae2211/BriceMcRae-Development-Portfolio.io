
"use strict";

import {
    SIGNUP_VALIDATION_MESSAGES as MESSAGES
} from "./signup-validation-messages.js";


/* =====================================================
   01. SIGNUP VALIDATION
===================================================== */

export function validateAccount(
    username,
    email,
    password,
    confirmation
) {

    username = username.trim();
    email = email.trim();


    /* REQUIRED FIELDS */

    if (
        !username ||
        !email ||
        !password ||
        !confirmation
    ) {

        throw Object.assign(
            new Error(MESSAGES.REQUIRED),
            { field: "general" }
        );

    }


    /* USERNAME LENGTH */

    if (
        username.length < 3 ||
        username.length > 32
    ) {

        throw Object.assign(
            new Error(MESSAGES.USERNAME_LENGTH),
            { field: "username" }
        );

    }


    /* EMAIL FORMAT */

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {

        throw Object.assign(
            new Error(MESSAGES.EMAIL_INVALID),
            { field: "email" }
        );

    }


    /* PASSWORD LENGTH: MINIMUM 5 CHARACTERS */

    if (password.length < 5) {

        throw Object.assign(
            new Error(MESSAGES.PASSWORD_LENGTH),
            { field: "password" }
        );

    }


    /* PASSWORD CONFIRMATION */

    if (password !== confirmation) {

        throw Object.assign(
            new Error(MESSAGES.PASSWORD_MISMATCH),
            { field: "confirmation" }
        );

    }


    return true;

}
