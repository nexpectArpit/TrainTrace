import React, { useEffect, useId, useRef, useState } from "react";
import { fmt } from "./Common";
import "./ImageDropzone.css";

/** Drag-and-drop image upload zone with instant thumbnail preview. */
export default function ImageDropzone({
  id,
  name = "file",
  file,
  onFileChange,
  required = false,
  accept = "image/png,image/jpeg",
}) {
  const fallbackId = useId();
  const inputId = id || fallbackId;
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleFiles = (files) => {
    const next = files?.[0];
    if (!next) return;
    onFileChange(next);
  };

  return (
    <div
      className={`tt-dropzone${dragging ? " is-dragging" : ""}${file ? " has-file" : ""}`}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        handleFiles(event.dataTransfer?.files);
      }}
    >
      <input
        ref={inputRef}
        id={inputId}
        name={name}
        type="file"
        accept={accept}
        required={required && !file}
        className="tt-dropzone-input"
        onChange={(event) => handleFiles(event.target.files)}
      />

      {file && previewUrl ? (
        <div className="tt-dropzone-preview">
          <img src={previewUrl} alt={`Preview: ${file.name}`} />
          <div className="tt-dropzone-meta">
            <strong>{file.name}</strong>
            <small>{fmt(file.size / 1024, 1)} KB</small>
          </div>
          <div className="tt-dropzone-actions">
            <button
              type="button"
              className="link"
              onClick={() => inputRef.current?.click()}
            >
              Replace
            </button>
            <button
              type="button"
              className="link"
              onClick={() => {
                if (inputRef.current) inputRef.current.value = "";
                onFileChange(null);
              }}
            >
              Clear
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="tt-dropzone-empty"
          onClick={() => inputRef.current?.click()}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            width="20"
            height="20"
            aria-hidden="true"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          <span>
            <strong>Drop image here</strong> or click to browse
          </span>
          <small>PNG or JPEG · up to 5 MB</small>
        </button>
      )}
    </div>
  );
}
