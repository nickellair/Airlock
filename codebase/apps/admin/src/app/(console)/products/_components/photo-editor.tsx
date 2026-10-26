"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import type { PhotoCrop, ProductPhotoSource } from "@app/contracts";
import { AlertIcon, UploadIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Thumb } from "@/components/ui/thumb";
import { Dropzone } from "@/components/domain/transfer/dropzone";
import {
  applyProductPhotoAction,
  cropProductPhotoAction,
  uploadProductPhotoAction,
} from "../actions";

/**
 * Setting one product's photo: choose, crop, look at it, keep it.
 *
 * The crop is a drag rather than a submit, so this talks to the Server
 * Actions directly instead of through `useActionState` — a form round trip
 * per pixel would be absurd, and each step needs the reply in hand before it
 * can draw the next one.
 *
 * Nothing touches the product until the last button. Closing the window at
 * any earlier point leaves the catalogue exactly as it was; the bytes already
 * uploaded become orphans in the store, which is the same bargain the bulk
 * photo import already makes.
 */

/** The crop window, in CSS pixels. Square because every product photo is. */
const FRAME = 320;

/** How far past "just covers the frame" the zoom goes. */
const MAX_ZOOM = 4;

type Step =
  | { name: "choose" }
  | { name: "crop"; source: ProductPhotoSource }
  | { name: "review"; source: ProductPhotoSource; crop: PhotoCrop; url: string };

export function PhotoEditor({
  productId,
  productName,
  currentUrl,
  returnHref,
}: {
  productId: string;
  productName: string;
  currentUrl: string | null;
  /** The product panel this window sits on top of. */
  returnHref: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ name: "choose" });
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(work: () => Promise<void>) {
    setError(null);
    startTransition(async () => {
      await work();
    });
  }

  function choose(chosen: File[]) {
    const file = chosen.at(0);
    setFiles(chosen);
    if (!file) return;

    run(async () => {
      const form = new FormData();
      form.append("file", file);

      const result = await uploadProductPhotoAction(productId, form);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setStep({ name: "crop", source: result });
    });
  }

  function cut(source: ProductPhotoSource, crop: PhotoCrop) {
    run(async () => {
      const result = await cropProductPhotoAction(productId, source.token, crop);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setStep({ name: "review", source, crop, url: result.url });
    });
  }

  function keep(source: ProductPhotoSource, crop: PhotoCrop) {
    run(async () => {
      const result = await applyProductPhotoAction(productId, source.token, crop);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      // Back to the panel, with the catalogue behind it showing the new photo.
      router.push(returnHref, { scroll: false });
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {step.name === "choose" && (
        <>
          {currentUrl && (
            <div className="flex items-center gap-3">
              <Thumb src={currentUrl} name={productName} size={64} />
              <span className="text-xs text-muted">
                Uploading a photo replaces this one.
              </span>
            </div>
          )}

          <Dropzone
            name="file"
            accept="image/jpeg,image/png,image/webp"
            hint="JPG, PNG or WebP. It will be cropped square."
            files={files}
            onFiles={choose}
            disabled={pending}
          />
        </>
      )}

      {step.name === "crop" && (
        <CropStep
          source={step.source}
          pending={pending}
          onBack={() => setStep({ name: "choose" })}
          onCut={(crop) => cut(step.source, crop)}
        />
      )}

      {step.name === "review" && (
        <div className="space-y-4">
          <div className="flex justify-center">
            <Thumb src={step.url} name={productName} size={240} />
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => setStep({ name: "crop", source: step.source })}
              disabled={pending}
            >
              Back
            </Button>
            <Button onClick={() => keep(step.source, step.crop)} disabled={pending}>
              {pending ? "Saving…" : "Save photo"}
            </Button>
          </div>
        </div>
      )}

      {pending && step.name === "choose" && (
        <p className="text-xs text-muted" aria-live="polite">
          Uploading…
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-control bg-tint-danger px-3 py-2.5 text-xs font-semibold text-danger"
        >
          <AlertIcon size={14} className="mt-px shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Drag to move, slide to zoom.
 *
 * Drawn as a CSS background rather than an `<img>`: the picture is fetched
 * once and then panned and scaled by `background-position` and
 * `background-size`, so a drag never re-requests anything.
 *
 * The scale floor is whatever makes the shorter edge fill the frame, which is
 * what makes "the square is always full of picture" true by construction
 * rather than by validation.
 */
function CropStep({
  source,
  pending,
  onBack,
  onCut,
}: {
  source: ProductPhotoSource;
  pending: boolean;
  onBack: () => void;
  onCut: (crop: PhotoCrop) => void;
}) {
  const minScale = FRAME / Math.min(source.width, source.height);
  const [scale, setScale] = useState(minScale);
  const [offset, setOffset] = useState(() => ({
    x: (FRAME - source.width * minScale) / 2,
    y: (FRAME - source.height * minScale) / 2,
  }));
  const drag = useRef<{ x: number; y: number } | null>(null);

  function clamp(x: number, y: number, at: number) {
    return {
      x: Math.min(0, Math.max(FRAME - source.width * at, x)),
      y: Math.min(0, Math.max(FRAME - source.height * at, y)),
    };
  }

  function zoom(next: number) {
    // Hold the middle of the frame still, so zooming does not also pan.
    const centreX = (-offset.x + FRAME / 2) / scale;
    const centreY = (-offset.y + FRAME / 2) / scale;

    setScale(next);
    setOffset(
      clamp(FRAME / 2 - centreX * next, FRAME / 2 - centreY * next, next),
    );
  }

  function crop(): PhotoCrop {
    return {
      x: Math.round(-offset.x / scale),
      y: Math.round(-offset.y / scale),
      size: Math.round(FRAME / scale),
    };
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-center">
        <div
          role="application"
          aria-label="Drag to choose the part of the photo to keep"
          className="relative cursor-grab touch-none overflow-hidden rounded-card border border-border bg-sunken active:cursor-grabbing"
          style={{
            width: FRAME,
            height: FRAME,
            backgroundImage: `url(${source.url})`,
            backgroundRepeat: "no-repeat",
            backgroundSize: `${source.width * scale}px ${source.height * scale}px`,
            backgroundPosition: `${offset.x}px ${offset.y}px`,
          }}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { x: event.clientX - offset.x, y: event.clientY - offset.y };
          }}
          onPointerMove={(event) => {
            if (!drag.current) return;
            setOffset(
              clamp(event.clientX - drag.current.x, event.clientY - drag.current.y, scale),
            );
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
        />
      </div>

      <label className="flex items-center gap-3 text-xs text-muted">
        Zoom
        <input
          type="range"
          className="h-1 flex-1 accent-[var(--acme-green)]"
          min={minScale}
          max={minScale * MAX_ZOOM}
          step={minScale / 100}
          value={scale}
          onChange={(event) => zoom(Number(event.target.value))}
        />
      </label>

      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onBack} disabled={pending}>
          Choose another
        </Button>
        <Button onClick={() => onCut(crop())} disabled={pending}>
          {pending ? "Cropping…" : "Continue"}
        </Button>
      </div>
    </div>
  );
}

/** The button the product panel shows in place of a plain thumbnail. */
export function PhotoButton({
  href,
  src,
  name,
}: {
  href: string;
  src: string | null;
  name: string;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-label={src ? `Change the photo for ${name}` : `Add a photo for ${name}`}
      className="group relative inline-flex rounded-icon-sm outline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
    >
      <Thumb src={src ?? undefined} name={name} size={88} />
      <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-icon-sm bg-overlay text-[11px] font-semibold text-on-dark opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
        <UploadIcon size={16} />
        {src ? "Change" : "Add photo"}
      </span>
    </Link>
  );
}
