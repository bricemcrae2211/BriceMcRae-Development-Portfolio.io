"use strict";

(() => {
    const S = window.ProjectSystem;

    if (!S) {
        throw new Error("Load 01-project-config.js first.");
    }

    function collect() {
        const output = {};
        const root = S.container();

        if (!root) return output;

        const fields = root.querySelectorAll(
            'input:not([type="file"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]), textarea, select'
        );

        fields.forEach((el, index) => {
            const key =
                el.name ||
                el.id ||
                el.dataset.name ||
                `unnamedField_${index}`;

            const value = String(el.value ?? "");

            if (!value.trim()) return;

            if (Object.prototype.hasOwnProperty.call(output, key)) {
                if (!Array.isArray(output[key])) {
                    output[key] = [output[key]];
                }

                output[key].push(value);
            } else {
                output[key] = value;
            }
        });

        return output;
    }

    window.ProjectTextInformationLoader = Object.freeze({
        collect
    });

})();