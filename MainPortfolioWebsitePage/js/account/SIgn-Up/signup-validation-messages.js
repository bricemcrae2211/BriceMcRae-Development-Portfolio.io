
"use strict";

/* =====================================================
   SIGNUP VALIDATION MESSAGES
===================================================== */

export const SIGNUP_VALIDATION_MESSAGES = {

    REQUIRED:
        "Please complete all account fields.",

    USERNAME_LENGTH:
        "Username must contain between 3 and 32 characters.",

    USERNAME_CHARACTERS:
        "Username can only contain letters, numbers, underscores and hyphens.",

    EMAIL_INVALID:
        "Please enter a valid email address.",

    PASSWORD_LENGTH:
        "Password must contain at least 5 characters.",

    PASSWORD_MISMATCH:
        "Your passwords do not match.",

    SUCCESS:
        "SUCCESS! All registration inputs are valid."

};


/* =====================================================
   VALIDATION MESSAGE PREFIXES
===================================================== */

export const SIGNUP_VALIDATION_PREFIXES = {

    username: "USERNAME ERROR: ",

    email: "EMAIL ERROR: ",

    password: "PASSWORD ERROR: ",

    confirmation: "PASSWORD CONFIRMATION ERROR: ",

    general: "VALIDATION ERROR: "

};
