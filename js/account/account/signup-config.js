
"use strict";

/* =====================================================
   01. GITHUB REPOSITORY
===================================================== */

export const OWNER = "bricemcrae2211";

export const REPOSITORY =
    "BriceMcRae-Development-Portfolio.io";

export const BRANCH = "main";


/* =====================================================
   02. ACCOUNT JSON PATH
===================================================== */

export const ACCOUNT_PATH =
    "account/account.json";


/* =====================================================
   03. GITHUB TOKEN FILE
===================================================== */

export const TOKEN_FILE_PATH =
    "4ENCdata/github-token.enc";

export const TOKEN_RAW_URL =
    `https://raw.githubusercontent.com/${OWNER}/${REPOSITORY}/${BRANCH}/${TOKEN_FILE_PATH}`;


/* =====================================================
   04. GITHUB API URLS
===================================================== */

export const GITHUB_API_BASE =
    `https://api.github.com/repos/${OWNER}/${REPOSITORY}/contents/`;

export const API_URL =
    `${GITHUB_API_BASE}${ACCOUNT_PATH}`;


/* =====================================================
   05. TOKEN ENCRYPTION SETTINGS

   These settings are ONLY for retrieving the
   existing encrypted GitHub access token.
===================================================== */

export const TOKEN_ENVELOPE_VERSION = 2;

export const TOKEN_ALGORITHM = "AES-256-GCM";

export const TOKEN_KDF = "PBKDF2-SHA256";

export const TOKEN_KDF_ITERATIONS = 310000;


export const TOKEN_DATABASE_NAME =
    "GitHubEncryptionDatabase";

export const TOKEN_DATABASE_VERSION = 1;

export const TOKEN_DATABASE_STORE =
    "encryptionKeys";

export const TOKEN_DATABASE_KEY =
    "github-password-device-key";


/* =====================================================
   06. GITHUB API SETTINGS
===================================================== */

export const GITHUB_API_VERSION =
    "2022-11-28";

export const GITHUB_ACCEPT_HEADER =
    "application/vnd.github+json";
