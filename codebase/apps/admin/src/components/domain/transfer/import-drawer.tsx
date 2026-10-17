"use client";

import { startTransition, useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import type { ImportKind, ImportRunSummary, SheetAssignment } from "@app/contracts";
import { AlertIcon, CheckIcon, DownloadIcon } from "@/components/icons";
import { Button, ButtonLink } from "@/components/ui/button";
import { Eyebrow } from "@/components/ui/eyebrow";
import { Drawer } from "@/components/ui/overlay";
import type { TransferPlace } from "@/lib/data/transfer";
import { importAction } from "@/app/(console)/_actions/transfer";
import { IMPORT_IDLE, type ImportState } from "@/lib/transfer-state";
import { Dropzone } from "./dropzone";
import { ImportHistory } from "./import-history";
import { PreviewTable } from "./preview-table";
import { SheetMapping } from "./sheet-mapping";

/**
 * The import window. One component, every place the spec lists.
 *
 * The three steps are the spec's own: download a template and upload a file,
 * look at what would happen, then confirm. What makes it safe to click
 * through is that the first two write nothing — the preview is stored, the
 * data is not — so backing out costs nothing and re-uploading a corrected
 * file is the normal way to use it rather than a recovery path.
 */
export function ImportDrawer({
  place,
  returnHref,
  history,
  clients,
  onlyClient,
}: {
  place: TransferPlace;
  returnHref: string;
  history: ImportRunSummary[];
  /** For assigning the tabs of Acme's price sheet. Empty for other kinds. */
  clients: { code: string; name: string }[];
  /** Set when the window was opened from one client's own page. */
  onlyClient?: { code: string; name: string };
}) {
  const router = useRouter();
  const [state, dispatch, pending] = useActionState(importAction, IMPORT_IDLE);
  const [files, setFiles] = useState<File[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});

  // The result step carries no error; see `failed` in the actions module.
  const error = state.step === "done" ? undefined : state.error;

  /**
   * Re-run the preview with the tabs assigned by hand.
   *
   * The file is re-sent from state rather than re-read from the input: the
   * input may have been re-rendered since, and a preview is cheap to run
   * again — nothing was written the first time.
   */
  function reassign(next: Record<string, string>) {
    setMapping(next);

    const file = files[0];
    if (!file) return;

    const form = new FormData();
    form.set("kind", place.kind);
    form.set("file", file);
    form.set("mapping", JSON.stringify(next));
    if (onlyClient) form.set("onlyClient", onlyClient.code);
    startTransition(() => dispatch(form));
  }

  function close() {
    router.push(returnHref, { scroll: false });
    // A confirmed import changed the list behind the window.
    if (state.step === "done") router.refresh();
  }

  return (
    <Drawer
      returnHref={returnHref}
      title={
        onlyClient
          ? `Import ${place.title.toLowerCase()} for ${onlyClient.name}`
          : `Import ${place.title.toLowerCase()}`
      }
      subtitle={
        onlyClient
          ? `${place.does} Rows for any other client are skipped — import those from the Clients list.`
          : `${place.does} Rows are matched by ${place.matchedBy.toLowerCase()}.`
      }
      footer={
        <Footer
          state={state}
          pending={pending}
          onClose={close}
          onConfirm={(runId) => {
            const form = new FormData();
            form.set("intent", "confirm");
            form.set("runId", runId);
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
          <ChooseStep
            place={place}
            files={files}
            pending={pending}
            onFiles={setFiles}
            dispatch={dispatch}
            onlyClient={onlyClient?.code}
          />
        )}

        {state.step === "preview" && (
          <div className="space-y-4">
            <p className="text-xs text-muted">
              Nothing has been saved yet. This is what{" "}
              <span className="font-semibold text-ink">
                {state.preview.fileName}
              </span>{" "}
              would do.
            </p>

            {state.preview.sheets && (
              <SheetMapping
                sheets={state.preview.sheets as SheetAssignment[]}
                clients={clients}
                value={mapping}
                onChange={reassign}
                disabled={pending}
              />
            )}

            <PreviewTable
              rows={state.preview.rows}
              counts={state.preview.counts}
              multiSheet={Boolean(state.preview.sheets)}
            />

            {state.preview.counts.needsAttention > 0 && (
              <SkippedNote runId={state.preview.runId} />
            )}
          </div>
        )}

        {state.step === "done" && <DoneStep state={state} />}

        {state.step === "choose" && (
          <>
            <hr className="border-border" />
            <ImportHistory runs={history} />
          </>
        )}
      </div>
    </Drawer>
  );
}

function ChooseStep({
  place,
  files,
  pending,
  onFiles,
  dispatch,
  onlyClient,
}: {
  place: TransferPlace;
  files: File[];
  pending: boolean;
  onFiles: (files: File[]) => void;
  dispatch: (formData: FormData) => void;
  onlyClient?: string;
}) {
  return (
    <form action={dispatch} className="space-y-4">
      <input type="hidden" name="kind" value={place.kind} />
      {onlyClient && (
        <input type="hidden" name="onlyClient" value={onlyClient} />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-sunken px-4 py-3">
        <div>
          <Eyebrow as="h3">Step 1 · Start from the template</Eyebrow>
          <p className="mt-0.5 text-xs text-muted">
            The right columns and two example rows.
          </p>
        </div>
        <ButtonLink
          href={`/downloads/templates/${templateKind(place.kind)}`}
          size="sm"
          prefetch={false}
        >
          <DownloadIcon size={14} />
          Download template
        </ButtonLink>
      </div>

      <div>
        <Eyebrow as="h3" className="mb-2">
          Step 2 · Upload your file
        </Eyebrow>
        <Dropzone
          name="file"
          accept=".xlsx,.csv"
          hint="Excel (.xlsx) or CSV. Any column order; extra columns are ignored."
          files={files}
          onFiles={onFiles}
          disabled={pending}
        />
      </div>

      <Button
        type="submit"
        variant="primary"
        disabled={pending || files.length === 0}
        className="w-full"
      >
        {pending ? "Reading the file…" : "Preview the import"}
      </Button>
    </form>
  );
}

function DoneStep({ state }: { state: Extract<ImportState, { step: "done" }> }) {
  const { result } = state;

  return (
    <div className="space-y-4 text-center">
      <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-tint-ok text-ok">
        <CheckIcon size={24} />
      </span>

      <div>
        <p className="font-display text-lg font-bold text-ink">Import finished</p>
        <p className="mt-1 text-sm text-muted">
          Added {result.added} · Updated {result.updated} · Skipped{" "}
          {result.skipped}
        </p>
      </div>

      {result.skipped > 0 && (
        <div className="rounded-card bg-tint-warn/50 px-4 py-3 text-left">
          <p className="text-xs text-ink">
            {result.skipped} row{result.skipped === 1 ? " was" : "s were"}{" "}
            skipped. Download them, fix them in Excel and upload again — the
            file comes back with the same columns plus a Reason.
          </p>
          <ButtonLink
            href={`/downloads/skipped/${result.runId}`}
            size="sm"
            className="mt-2.5"
            prefetch={false}
          >
            <DownloadIcon size={14} />
            Download skipped rows
          </ButtonLink>
        </div>
      )}
    </div>
  );
}

/** Offered before confirming too: the fixes can be prepared in parallel. */
function SkippedNote({ runId }: { runId: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-tint-warn/50 px-4 py-3">
      <p className="text-xs text-ink">
        Rows that need attention are skipped. The rest still import.
      </p>
      <ButtonLink href={`/downloads/skipped/${runId}`} size="sm" prefetch={false}>
        <DownloadIcon size={14} />
        Download skipped rows
      </ButtonLink>
    </div>
  );
}

/**
 * Confirm dispatches to the same action the upload did, through the same
 * `useActionState` — a second hook here would hold a second copy of the
 * step, and the one it started on is "choose", so confirm would quietly do
 * nothing.
 */
function Footer({
  state,
  pending,
  onClose,
  onConfirm,
}: {
  state: ImportState;
  pending: boolean;
  onClose: () => void;
  onConfirm: (runId: string) => void;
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

  const { counts, runId } = state.preview;
  const willWrite = counts.new + counts.updated;

  return (
    <div className="flex w-full items-center gap-2">
      <p className="mr-auto text-xs text-muted">
        {willWrite === 0
          ? "Nothing in this file would change anything."
          : `${willWrite} row${willWrite === 1 ? "" : "s"} will be written.`}
      </p>

      <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
        Cancel
      </Button>

      <Button
        type="button"
        variant="gold"
        disabled={pending || willWrite === 0}
        onClick={() => onConfirm(runId)}
      >
        {pending ? "Importing…" : "Confirm import"}
      </Button>
    </div>
  );
}

/**
 * Acme's price sheet has no template of its own — it *is* Acme's own file, and
 * the columns an import of it accepts are the approved-products ones.
 */
function templateKind(kind: ImportKind): string {
  return kind === "priceSheet" ? "approvedProducts" : kind;
}
