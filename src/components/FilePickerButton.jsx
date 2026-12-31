import React from "react";

/**
 * @typedef {import("../hooks/useOlderFileHistory").SavedFile} SavedFile
 */

/**
 *
 * @param {object} props
 * @param {(file: (File|SavedFile)?) => void} props.onChange
 * @param {(error: Error) => void} props.onError
 * @returns
 */
export function FilePickerButton({ onChange, onError }) {
    const [useFileInput, setUseFileInput] = React.useState(!window.showOpenFilePicker);

    if (window.showOpenFilePicker && !useFileInput) {
        return (
            <button
                className="OpenFilePage-Button"
                onClick={async () => {
                    try {
                        /** @type {FileSystemFileHandle[]} */
                        const [handle] = await window.showOpenFilePicker({ types: [{ description: "PST Files", accept: { "application/octet": [".pst"] } }] });
                        const file = await handle.getFile();
                        const { name, size } = file;
                        onChange({ handle, name, size, lastOpenDate: new Date() });
                    }
                    catch (error) {
                        if (error instanceof DOMException && error.name === "AbortError") return;
                        setUseFileInput(true);
                        onError(error instanceof Error ? error : new Error("Unable to open the selected file."));
                    }
                }}
            >
                <span>📂</span>
                Open File
            </button>
        );
    }

    return (
        <label
            className="OpenFilePage-Button OpenFilePage-Button--Fallback"
        >
            <span>📄</span>
            Choose File
            <input
                type="file"
                className="visually-hidden"
                accept=".pst"
                onChange={e => { onChange(e.target.files?.[0] || null); e.target.value = ""; }} />
        </label>
    );
}
