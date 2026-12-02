
"use strict";

/* =========================================
   ACCOUNT PAGE SWITCH CONTROLLER
========================================= */

(function () {

    /* =========================================
       ACCOUNT SECTIONS
    ========================================= */

    const signInSection = document.getElementById("signInSection");
    const signUpSection = document.getElementById("signUpSection");
    const adminSignUpSection = document.getElementById("adminSignUpSection");


    /* =========================================
       SHOW ACCOUNT PAGE
    ========================================= */

    function showAccountPage(page) {

        signInSection.hidden = page !== "signin";
        signUpSection.hidden = page !== "signup";
        adminSignUpSection.hidden = page !== "admin";

    }


    /* =========================================
       SIGN IN BUTTON
    ========================================= */

    document.getElementById("showSignIn")?.addEventListener("click", function () {

        showAccountPage("signin");

    });


    /* =========================================
       SIGN UP BUTTON
    ========================================= */

    document.getElementById("showSignUp")?.addEventListener("click", function () {

        showAccountPage("signup");

    });


    /* =========================================
       ADMIN SIGN UP BUTTON
    ========================================= */

    document.getElementById("showAdminSignUp")?.addEventListener("click", function () {

        showAccountPage("admin");

    });


    /* =========================================
       BACK TO SIGN IN
    ========================================= */

    document.getElementById("backToSignIn")?.addEventListener("click", function () {

        showAccountPage("signin");

    });


    /* =========================================
       BACK TO SIGN UP
    ========================================= */

    document.getElementById("backToSignUp")?.addEventListener("click", function () {

        showAccountPage("signup");

    });


    /* =========================================
       BACK TO NORMAL SIGN UP FROM ADMIN
    ========================================= */

    document.getElementById("backToSignUpFromAdmin")?.addEventListener("click", function () {

        showAccountPage("signup");

    });

})();
