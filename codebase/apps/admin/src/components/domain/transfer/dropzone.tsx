"use client";

import { useId, useRef, useState } from "react";
import { FileIcon, UploadIcon } from "@/components/icons";
import { cn } from "@/lib/utils/cn";

/**
 * "Drag-and-drop or browse", as the spec puts it.
 *
 * The visible control is a real `<input type="file">` wrapped in a label, so
 * the keyboard, the file picker and form submission all work without help —
 * the drop handling is an addition on top of that rather than a replacement
 * for it. A div with an onClick would look the same and be unreachable by
 * keyboard, which is the trap this shape avoids.
 */
export function Dropzone({
  name,
  accept,
  multiple = false,
  hint,
  files,
  onFiles,
  disabled,
}: {
  name: string;
  accept: string;
  multiple?: boolean;
  hint: string;
  /** Held by the parent: a re-preview sends the same file again. */
  files: File[];
  onFiles: (files: File[]) => void;
  disabled?: boolean;
}) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  /**
   * Put dropped files into the real input as well as into state.
   *
   * Without this the input stays empty and the form posts nothing: a drop
   * is not a change event. `DataTransfer` is the only way to write a
   * FileList, and every browser this runs in supports it.
   */
  function take(list: FileList | null) {
    if (!list || list.length === 0) return;

    const chosen = multiple ? [...list] : [list[0]!];
    const transfer = new DataTransfer();
    for (const file of chosen) transfer.items.add(file);
    if (input.current) input.current.files = transfer.files;

    onFiles(chosen);
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        if (!disabled) take(event.dataTransfer.files);
      }}
      className={cn(
        "rounded-card border-2 border-dashed transition-colors",
        over ? "border-gold bg-tint-gold/50" : "border-border bg-sunken",
        disabled && "opacity-60",
      )}
    >
      <label
        htmlFor={inputId}
        className={cn(
          "flex cursor-pointer flex-col items-center gap-2 px-5 py-10 text-center",
          disabled && "cursor-default",
        )}
      >
        <span className="flex size-11 items-center justify-center rounded-icon-sm bg-card text-muted">
          <UploadIcon size={20} />
        </span>
        <span className="text-sm font-semibold text-ink">
          Drop {multiple ? "files" : "a file"} here, or browse
        </span>
        <span className="text-xs text-muted">{hint}</span>

        <input
          ref={input}
          id={inputId}
          name={name}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          className="sr-only"
          onChange={(event) => take(event.currentTarget.files)}
        />
      </label>

      {files.length > 0 && (
        <ul className="space-y-1 border-t border-border px-5 py-3">
          {files.slice(0, 6).map((file) => (
            <li
              key={file.name}
              className="flex items-center gap-2 text-xs text-muted"
            >
              <FileIcon size={14} />
              <span className="truncate text-ink">{file.name}</span>
              <span className="ml-auto shrink-0 tabular-nums">
                {readableSize(file.size)}
              </span>
            </li>
          ))}
          {files.length > 6 && (
            <li className="text-xs text-muted">
              and {files.length - 6} more
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

function readableSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
