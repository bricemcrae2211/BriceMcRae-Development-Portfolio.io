
"use strict";

(function () {

    let activeEditor = null;

    /* =============================================
       EDIT MODE
    ============================================= */

    function isEditModeEnabled() {
        return window.TextEditMode?.isEnabled() === true;
    }

    /* =============================================
       GET ATTACHED TEXT
    ============================================= */

    function getAttachedTextNode(slot) {

        if (!slot?.isConnected) {
            return null;
        }

        const node = slot.nextSibling;

        if (
            node &&
            node.nodeType === Node.TEXT_NODE &&
            node.textContent.trim()
        ) {
            return node;
        }

        return null;
    }

    /* =============================================
       START EDITING
    ============================================= */

    function startEditing(slot) {

        if (!isEditModeEnabled() || !slot) {
            return;
        }

        if (activeEditor) {

            if (activeEditor.slot === slot) {
                return;
            }

            cancelEditing();
        }

        const textNode = getAttachedTextNode(slot);

        if (!textNode) {
            console.error("[Text Editor] Text node not found.");
            return;
        }

        const originalText = textNode.textContent;

        const editor = document.createElement("span");

        editor.contentEditable = "true";

        editor.setAttribute(
            "data-text-edit-editor",
            "true"
        );

        editor.textContent = originalText;

        textNode.replaceWith(editor);

        activeEditor = {
            slot: slot,
            element: editor,
            originalText: originalText
        };

        editor.focus();

        const selection = window.getSelection();
        const range = document.createRange();

        range.selectNodeContents(editor);
        range.collapse(false);

        selection.removeAllRanges();
        selection.addRange(range);

        console.log("[Text Editor] Editing started.");

    }

    /* =============================================
       RESTORE TEXT
    ============================================= */

    function restoreText(text) {

        if (!activeEditor) {
            return;
        }

        const editor = activeEditor.element;

        if (!editor.isConnected) {
            return;
        }

        editor.replaceWith(
            document.createTextNode(text)
        );

    }

    /* =============================================
       CONFIRM EDITING
    ============================================= */

    function confirmEditing() {

        if (!activeEditor || !isEditModeEnabled()) {
            return;
        }

        const current = activeEditor;

        const newText = current.element.textContent;

        restoreText(newText);

        activeEditor = null;

        document.dispatchEvent(
            new CustomEvent("textEditValueConfirmed", {

                detail: {
                    slot: current.slot,

                    target:
                        current.slot.dataset.textEditTarget,

                    oldText: current.originalText,

                    newText: newText

                }

            })
        );

        console.log("[Text Editor] Changes confirmed.");

    }

    /* =============================================
       CANCEL ACTIVE EDITOR
    ============================================= */

    function cancelEditing() {

        if (!activeEditor) {
            return;
        }

        const current = activeEditor;

        restoreText(current.originalText);

        activeEditor = null;

        document.dispatchEvent(
            new CustomEvent("textEditValueCancelled", {

                detail: {
                    slot: current.slot,
                    target: current.slot.dataset.textEditTarget
                }

            })
        );

        console.log("[Text Editor] Active edit cancelled.");

    }

    /* =============================================
       PENCIL CLICK
    ============================================= */

    function handlePencilClick(event) {

        startEditing(event.detail?.slot);

    }

    /* =============================================
       INDIVIDUAL CONFIRM / CANCEL
    ============================================= */

    function handleConfirm(event) {

        if (
            activeEditor &&
            event.detail?.slot === activeEditor.slot
        ) {
            confirmEditing();
        }

    }

    function handleCancel(event) {

        if (
            activeEditor &&
            event.detail?.slot === activeEditor.slot
        ) {
            cancelEditing();
        }

    }

    /* =============================================
       TOOLBAR SAVE / CANCEL REQUESTS
    ============================================= */

    function handleToolbarConfirm() {

        if (activeEditor) {
            confirmEditing();
        }

    }

    function handleToolbarCancel() {

        if (activeEditor) {
            cancelEditing();
        }

    }

    /* =============================================
       KEYBOARD
    ============================================= */

    function handleKeyboard(event) {

        if (
            !activeEditor ||
            event.target !== activeEditor.element
        ) {
            return;
        }

        if (event.key === "Escape") {

            event.preventDefault();

            cancelEditing();

            return;
        }

        if (
            event.key === "Enter" &&
            (event.ctrlKey || event.metaKey)
        ) {

            event.preventDefault();

            confirmEditing();

        }

    }

    /* =============================================
       EDIT MODE CHANGED
    ============================================= */

    function handleModeChanged(event) {

        if (event.detail?.enabled !== true) {
            cancelEditing();
        }

    }

    /* =============================================
       INITIALIZE
    ============================================= */

    function initialize() {

        document.addEventListener(
            "textEditPencilClicked",
            handlePencilClick
        );

        document.addEventListener(
            "textEditConfirmClicked",
            handleConfirm
        );

        document.addEventListener(
            "textEditCancelClicked",
            handleCancel
        );

        document.addEventListener(
            "textEditConfirmActiveRequested",
            handleToolbarConfirm
        );

        document.addEventListener(
            "textEditCancelActiveRequested",
            handleToolbarCancel
        );

        document.addEventListener(
            "keydown",
            handleKeyboard
        );

        window.addEventListener(
            "editTextModeChanged",
            handleModeChanged
        );

        console.log("[Text Editor] Initialized.");

    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialize,
            { once: true }
        );

    } else {

        initialize();

    }

})();
