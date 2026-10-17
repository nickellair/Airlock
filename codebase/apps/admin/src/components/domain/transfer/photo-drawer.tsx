"use client";

import { startTransition, useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  ImportRunSummary,
  PhotoPosition,
  PhotoPreviewItem,
} from "@app/contracts";
import { AlertIcon, CheckIcon, CropIcon, ImageIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eyebrow } from "@/components/ui/eyebrow";
import { Drawer } from "@/components/ui/overlay";
import { cn } from "@/lib/utils/cn";
import {
  photoAction,
  recropPhotoAction,
} from "@/app/(console)/_actions/transfer";
import { PHOTO_IDLE, type PhotoState } from "@/lib/transfer-state";
import { Dropzone } from "./dropzone";
import { ImportHistory } from "./import-history";

/**
 * Uploading product photos in bulk.
 *
 * The same two-phase shape as a spreadsheet import, with one difference that
 * is worth knowing: the files are stored as soon as they are uploaded, so the
 * preview can show the actual cropped result rather than a guess at it. Only
 * the link to the product waits for the confirm, which is why re-cropping
 * before confirming changes nothing a customer can see.
 */
export function PhotoDrawer({
  returnHref,
  history,
}: {
  returnHref: string;
  history: ImportRunSummary[];
}) {
  const router = useRouter();
  const [state, dispatch, pending] = useActionState(photoAction, PHOTO_IDLE);
  const [files, setFiles] = useState<File[]>([]);

  const error = state.step === "done" ? undefined : state.error;

  function close() {
    router.push(returnHref, { scroll: false });
    if (state.step === "done") router.refresh();
  }

  return (
    <Drawer
      returnHref={returnHref}
      title="Upload product photos"
      subtitle="The file name is the product code — PC-BRB.jpg is PC-BRB's photo. Each one is cropped square."
      footer={
        <PhotoFooter
          state={state}
          pending={pending}
          onClose={close}
          onConfirm={(runId, replace) => {
            const form = new FormData();
            form.set("intent", "confirm");
            form.set("runId", runId);
            for (const fileName of replace) form.append("replace", fileName);
            startTransition(() => dispatch(form));
          }}
        />
      }
    >
      <div className="space-y-5">
        {error && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-control bg-tint-danger px-3 py-2.5 text-xs font-semibold text-danger"
          >
            <AlertIcon size={14} className="mt-px shrink-0" />
            {error}
          </p>
        )}

        {state.step === "choose" && (
          <form action={dispatch} className="space-y-4">
            <Dropzone
              name="files"
              accept="image/jpeg,image/png,image/webp"
              multiple
              hint="JPG or PNG. Drop as many as you like — up to 200 at a time."
              files={files}
              onFiles={setFiles}
              disabled={pending}
            />

            <Button
              type="submit"
              variant="primary"
              disabled={pending || files.length === 0}
              className="w-full"
            >
              {pending
                ? `Cropping ${files.length} photo${files.length === 1 ? "" : "s"}…`
                : "Upload and match"}
            </Button>

            <hr className="border-border" />
            <ImportHistory runs={history} />
          </form>
        )}

        {state.step === "preview" && (
          <PhotoGrid
            runId={state.preview.runId}
            items={state.preview.items}
            counts={state.preview.counts}
          />
        )}

        {state.step === "done" && (
          <div className="space-y-3 py-6 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-tint-ok text-ok">
              <CheckIcon size={24} />
            </span>
            <p className="font-display text-lg font-bold text-ink">
              {state.result.applied} photo
              {state.result.applied === 1 ? "" : "s"} saved
            </p>
            {state.result.skipped > 0 && (
              <p className="text-sm text-muted">
                {state.result.skipped} left alone.
              </p>
            )}
          </div>
        )}
      </div>
    </Drawer>
  );
}

/**
 * The spec's three groups: matched photos, unmatched files, and products
 * that already have one.
 *
 * "Replace or keep" is a choice per photo and the default is keep, so an
 * upload of forty photos over a catalogue that already has pictures changes
 * nothing until somebody ticks something. That asymmetry is deliberate: a
 * wrong new photo is a nuisance, a wrong *replacement* loses the old one.
 */
function PhotoGrid({
  runId,
  items,
  counts,
}: {
  runId: string;
  items: PhotoPreviewItem[];
  counts: { new: number; replaces: number; unmatched: number; unreadable: number };
}) {
  const matched = items.filter((item) => item.outcome === "new");
  const replacing = items.filter((item) => item.outcome === "replaces");
  const rejected = items.filter(
    (item) => item.outcome === "unmatched" || item.outcome === "unreadable",
  );

  return (
    <div className="space-y-6">
      <p className="text-xs text-muted">
        Nothing is saved yet. {counts.new} new · {counts.replaces} would replace
        an existing photo · {counts.unmatched + counts.unreadable} need
        attention.
      </p>

      {matched.length > 0 && (
        <Group title={`New photos (${matched.length})`} hint="These will be saved.">
          <Tiles runId={runId} items={matched} />
        </Group>
      )}

      {replacing.length > 0 && (
        <Group
          title={`Products that already have a photo (${replacing.length})`}
          hint="Tick the ones to replace. Untouched products keep what they have."
        >
          <Tiles runId={runId} items={replacing} choosable />
        </Group>
      )}

      {rejected.length > 0 && (
        <Group
          title={`Unmatched files (${rejected.length})`}
          hint="These are skipped. Rename the file to the product code and upload again."
        >
          <ul className="space-y-1.5">
            {rejected.map((item) => (
              <li
                key={item.fileName}
                className="flex flex-wrap items-center gap-2 rounded-control bg-tint-warn/40 px-3 py-2"
              >
                <ImageIcon size={14} className="shrink-0 text-warn" />
                <span className="text-xs font-semibold text-ink">
                  {item.fileName}
                </span>
                <span className="text-xs text-muted">{item.reason}</span>
              </li>
            ))}
          </ul>
        </Group>
      )}
    </div>
  );
}

function Group({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2">
      <div>
        <Eyebrow as="h3">{title}</Eyebrow>
        <p className="mt-0.5 text-xs text-muted">{hint}</p>
      </div>
      {children}
    </section>
  );
}

function Tiles({
  runId,
  items,
  choosable = false,
}: {
  runId: string;
  items: PhotoPreviewItem[];
  choosable?: boolean;
}) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {items.map((item) => (
        <Tile key={item.fileName} runId={runId} item={item} choosable={choosable} />
      ))}
    </ul>
  );
}

/** The nine-point grid, laid out the way it reads on screen. */
const POSITIONS: { value: PhotoPosition; label: string }[] = [
  { value: "left top", label: "Top left" },
  { value: "top", label: "Top" },
  { value: "right top", label: "Top right" },
  { value: "left", label: "Left" },
  { value: "centre", label: "Centre" },
  { value: "right", label: "Right" },
  { value: "left bottom", label: "Bottom left" },
  { value: "bottom", label: "Bottom" },
  { value: "right bottom", label: "Bottom right" },
];

function Tile({
  runId,
  item,
  choosable,
}: {
  runId: string;
  item: PhotoPreviewItem;
  choosable: boolean;
}) {
  const [shown, setShown] = useState(item);
  const [adjusting, setAdjusting] = useState(false);
  const [busy, setBusy] = useState(false);

  async function recrop(position: PhotoPosition) {
    setBusy(true);
    const next = await recropPhotoAction(runId, item.fileName, position);
    setBusy(false);

    if ("error" in next) return;
    setShown(next);
  }

  return (
    <li className="overflow-hidden rounded-card border border-border bg-card">
      <div className="relative aspect-square bg-sunken">
        {shown.url && (
          /* eslint-disable-next-line @next/next/no-img-element --
             The preview URL changes on every re-crop and is thrown away when
             the window closes, so there is nothing for the image optimiser
             to cache and a cache entry per crop would be pure waste. */
          <img
            src={shown.url}
            alt={`${shown.productName ?? shown.fileName}, cropped ${shown.position}`}
            className={cn(
              "size-full object-cover transition-opacity",
              busy && "opacity-50",
            )}
          />
        )}

        <Button
          size="sm"
          variant="secondary"
          onClick={() => setAdjusting((open) => !open)}
          aria-expanded={adjusting}
          className="absolute bottom-2 right-2 shadow-sm"
        >
          <CropIcon size={13} />
          Crop
        </Button>
      </div>

      {adjusting && (
        <fieldset className="border-t border-border p-2.5">
          <legend className="sr-only">
            Where to crop {shown.fileName} from
          </legend>

          <div className="grid grid-cols-3 gap-1">
            {POSITIONS.map((position) => (
              <button
                key={position.value}
                type="button"
                disabled={busy}
                aria-pressed={shown.position === position.value}
                onClick={() => recrop(position.value)}
                title={position.label}
                className={cn(
                  "flex h-7 items-center justify-center rounded-control border",
                  shown.position === position.value
                    ? "border-gold bg-tint-gold"
                    : "border-border hover:border-border-strong",
                )}
              >
                <span className="sr-only">{position.label}</span>
                {/* The button's place in the grid is the meaning; the dot
                    just gives the hit area something to show. */}
                <span
                  aria-hidden
                  className={cn(
                    "size-1.5 rounded-full",
                    shown.position === position.value
                      ? "bg-gold-dk"
                      : "bg-border-strong",
                  )}
                />
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={busy}
            aria-pressed={shown.position === "subject"}
            onClick={() => recrop("subject")}
            className={cn(
              "mt-1 h-7 w-full rounded-control border text-[10px] font-semibold",
              shown.position === "subject"
                ? "border-gold bg-tint-gold text-gold-ink"
                : "border-border text-muted hover:border-border-strong",
            )}
          >
            Find the subject
          </button>
        </fieldset>
      )}

      <div className="space-y-1 border-t border-border px-3 py-2.5">
        <p className="truncate text-[13px] font-semibold text-ink">
          {shown.productName ?? shown.fileName}
        </p>
        <p className="truncate font-mono text-[11px] text-muted">{shown.code}</p>

        {choosable ? (
          <label className="mt-1 flex items-center gap-2 text-xs text-ink">
            <input
              type="checkbox"
              name="replace"
              value={shown.fileName}
              form="photo-confirm"
              className="size-3.5 accent-[var(--acme-green)]"
            />
            Replace the current photo
          </label>
        ) : (
          <Badge tone="green">Will be saved</Badge>
        )}
      </div>
    </li>
  );
}

function PhotoFooter({
  state,
  pending,
  onClose,
  onConfirm,
}: {
  state: PhotoState;
  pending: boolean;
  onClose: () => void;
  onConfirm: (runId: string, replace: string[]) => void;
}) {
  if (state.step === "done") {
    return (
      <Button variant="primary" onClick={onClose}>
        Done
      </Button>
    );
  }

  if (state.step !== "preview") {
    return (
      <Button variant="ghost" onClick={onClose}>
        Cancel
      </Button>
    );
  }

  const { runId, counts } = state.preview;

  return (
    /**
     * A real form so the "Replace" tickboxes — which live in the scrolling
     * body, not here — are collected by the browser rather than mirrored
     * into state. They are associated by `form="photo-confirm"`, which is
     * what that attribute is for.
     */
    <form
      id="photo-confirm"
      className="flex w-full items-center gap-2"
      action={(formData) =>
        onConfirm(runId, formData.getAll("replace").map(String))
      }
    >
      <p className="mr-auto text-xs text-muted">
        {counts.new} will be saved
        {counts.replaces > 0 && `, ${counts.replaces} can be replaced`}.
      </p>

      <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
        Cancel
      </Button>

      <Button type="submit" variant="gold" disabled={pending}>
        {pending ? "Saving…" : "Confirm"}
      </Button>
    </form>
  );
}
