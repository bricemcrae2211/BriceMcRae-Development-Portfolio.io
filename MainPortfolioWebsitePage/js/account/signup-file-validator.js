
"use strict";

/* =====================================================
   01. CONFIGURATION
===================================================== */

import {
    ACCOUNT_PATH
} from "./signup-config.js";


/* =====================================================
   02. ACCOUNT STRUCTURE
===================================================== */

export const ACCOUNT_FIELDS = Object.freeze([
    "accountId",
    "username",
    "email",
    "password",
    "isAdmin"
]);


/* =====================================================
   03. VALIDATE FILE CONFIGURATION

   Checks:
   - Account path exists.
   - Account path is a valid string.
   - Account path is safe.
===================================================== */

export function validateFileConfiguration() {

    const problems = [];

    if (
        typeof ACCOUNT_PATH !== "string" ||
        !ACCOUNT_PATH.trim()
    ) {

        problems.push(
            "Invalid account JSON path."
        );

    } else if (
        ACCOUNT_PATH.startsWith("/") ||
        ACCOUNT_PATH.includes("..") ||
        ACCOUNT_PATH.includes("\\") ||
        ACCOUNT_PATH.includes("?") ||
        ACCOUNT_PATH.includes("#")
    ) {

        problems.push(
            `Unsafe account JSON path: ${ACCOUNT_PATH}`
        );

    }

    if (problems.length > 0) {

        throw new Error(
            "File configuration validation failed: " +
            problems.join(" ")
        );

    }

    return {

        valid: true,

        problems: [],

        accountPath: ACCOUNT_PATH

    };

}


/* =====================================================
   04. VALIDATE ONE ACCOUNT

   Checks:
   - Account is an object.
   - Required fields exist.
   - Field values have correct types.
   - isAdmin is boolean.
   - No unexpected fields exist.

   Does NOT repair account records.
===================================================== */

export function validateAccountObject(account) {

    const problems = [];

    /*
     * CHECK OBJECT
     */

    if (
        !account ||
        typeof account !== "object" ||
        Array.isArray(account)
    ) {

        return {

            valid: false,

            problems: [
                "Account must be an object."
            ]

        };

    }

    const actualFields = Object.keys(account);

    /*
     * CHECK REQUIRED STRING FIELDS
     */

    const requiredStringFields = [
        "accountId",
        "username",
        "email",
        "password"
    ];

    for (const field of requiredStringFields) {

        if (
            typeof account[field] !== "string" ||
            !account[field].trim()
        ) {

            problems.push(
                `Missing or invalid field: ${field}.`
            );

        }

    }

    /*
     * CHECK ADMIN STATUS
     */

    if (typeof account.isAdmin !== "boolean") {

        problems.push(
            "isAdmin must be either true or false."
        );

    }

    /*
     * CHECK UNEXPECTED FIELDS
     */

    for (const field of actualFields) {

        if (!ACCOUNT_FIELDS.includes(field)) {

            problems.push(
                `Unexpected account field: ${field}.`
            );

        }

    }

    /*
     * CHECK MISSING FIELDS
     */

    for (const field of ACCOUNT_FIELDS) {

        if (!actualFields.includes(field)) {

            problems.push(
                `Missing account field: ${field}.`
            );

        }

    }

    return {

        valid: problems.length === 0,

        problems,

        fields: actualFields,

        expectedFields: [...ACCOUNT_FIELDS]

    };

}


/* =====================================================
   05. VALIDATE ACCOUNT COLLECTION

   Checks:
   - Collection is an object.
   - accounts exists.
   - accounts is an array.
   - Every account is valid.
   - Account IDs are unique.
   - Usernames are unique.
   - Emails are unique.

   Does NOT repair collections.
===================================================== */

export function validateAccountCollection(data) {

    /*
     * CHECK ROOT OBJECT
     */

    if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data)
    ) {

        return {

            valid: false,

            problems: [
                "Account collection must be an object."
            ],

            accountCount: 0

        };

    }

    /*
     * CHECK ACCOUNTS ARRAY
     */

    if (!Array.isArray(data.accounts)) {

        return {

            valid: false,

            problems: [
                "Account collection must contain an accounts array."
            ],

            accountCount: 0

        };

    }

    const problems = [];

    const accountIds = new Set();

    const usernames = new Set();

    const emails = new Set();

    /*
     * VALIDATE EVERY ACCOUNT
     */

    data.accounts.forEach((account, index) => {

        const accountNumber = index + 1;

        const validation =
            validateAccountObject(account);

        if (!validation.valid) {

            problems.push(
                ...validation.problems.map(problem =>
                    `Account ${accountNumber}: ${problem}`
                )
            );

        }

        /*
         * CHECK DUPLICATE ACCOUNT IDs
         */

        if (
            account &&
            typeof account.accountId === "string" &&
            account.accountId.trim()
        ) {

            if (accountIds.has(account.accountId)) {

                problems.push(
                    `Account ${accountNumber}: Duplicate account ID.`
                );

            } else {

                accountIds.add(account.accountId);

            }

        }

        /*
         * CHECK DUPLICATE USERNAMES
         */

        if (
            account &&
            typeof account.username === "string" &&
            account.username.trim()
        ) {

            const username =
                account.username.trim().toLowerCase();

            if (usernames.has(username)) {

                problems.push(
                    `Account ${accountNumber}: Duplicate username.`
                );

            } else {

                usernames.add(username);

            }

        }

        /*
         * CHECK DUPLICATE EMAILS
         */

        if (
            account &&
            typeof account.email === "string" &&
            account.email.trim()
        ) {

            const email =
                account.email.trim().toLowerCase();

            if (emails.has(email)) {

                problems.push(
                    `Account ${accountNumber}: Duplicate email.`
                );

            } else {

                emails.add(email);

            }

        }

    });

    return {

        valid: problems.length === 0,

        problems,

        accountCount: data.accounts.length,

        fields: [...ACCOUNT_FIELDS]

    };

}
