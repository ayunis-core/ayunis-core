import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { PiiText, resolvePiiTokens, usePiiMasks } from "@ayunis/chat/markdown";
import type { ToolCardProps } from "@ayunis/chat/tool-cards";
import type { SpreadsheetCell } from "@ayunis/spreadsheet-format";
import { Badge } from "@ayunis/ui/components/badge";
import { Button } from "@ayunis/ui/components/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@ayunis/ui/components/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ayunis/ui/components/table";
import type {
  PreparedWorksheetEdit,
  WorksheetEditErrorCode,
  WorksheetEditor,
} from "@/features/worksheet-edit/lib/worksheet-editor";
import {
  parseWorksheetEdit,
  toolCallOutcome,
  resolveWorksheetEditPii,
  type ColumnWidthChange,
  type WorksheetEdit,
} from "@/features/worksheet-edit/model/worksheet-edit";

export interface WorksheetEditCardProps extends ToolCardProps {
  readonly editor: WorksheetEditor;
}

type Feedback =
  | { readonly ok: true; readonly worksheetName: string }
  | {
      readonly ok: false;
      readonly code: WorksheetEditErrorCode | "unresolved_pii";
    };

type Busy = "preparing" | "applying" | null;

function displayCell(cell: SpreadsheetCell): string {
  return cell === null ? "" : String(cell);
}

function ColumnWidthText({ change }: Readonly<{ change: ColumnWidthChange }>) {
  const { t } = useTranslation("excel");
  return (
    <>
      {"width" in change
        ? t("worksheetEdit.columnWidth", {
            columns: change.columns,
            width: change.width,
          })
        : t("worksheetEdit.columnAutofit", { columns: change.columns })}
    </>
  );
}

function EditSummary({ edit }: Readonly<{ edit: WorksheetEdit }>) {
  const { t } = useTranslation("excel");
  return (
    <ul className="list-disc space-y-1 pl-4 text-sm">
      {edit.cells && (
        <li>{t("worksheetEdit.cells", { address: edit.cells.address })}</li>
      )}
      {edit.columnWidths?.map((change, index) => (
        <li key={index}>
          <ColumnWidthText change={change} />
        </li>
      ))}
      {edit.newName !== undefined && (
        <li>
          {t("worksheetEdit.rename")} <PiiText>{edit.newName}</PiiText>
        </li>
      )}
    </ul>
  );
}

function CellChanges({
  prepared,
}: Readonly<{ prepared: PreparedWorksheetEdit }>) {
  const { t } = useTranslation("excel");
  const { cellChanges } = prepared.preview;
  if (cellChanges.length === 0) return null;
  return (
    <div className="max-h-64 overflow-y-auto rounded-md border">
      <Table aria-label={t("worksheetEdit.changesCaption")}>
        <TableHeader>
          <TableRow>
            <TableHead>{t("worksheetEdit.cell")}</TableHead>
            <TableHead>{t("worksheetEdit.before")}</TableHead>
            <TableHead>{t("worksheetEdit.after")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {cellChanges.map((change) => (
            <TableRow key={change.address}>
              <TableCell>{change.address}</TableCell>
              <TableCell className="break-all">{change.before}</TableCell>
              <TableCell className="break-all">
                <PiiText>{displayCell(change.after)}</PiiText>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function ConfirmationActions({
  onApply,
  onCancel,
}: Readonly<{ onApply: () => void; onCancel: () => void }>) {
  const { t } = useTranslation("excel");
  return (
    <div className="flex items-center justify-end gap-2">
      <Button
        data-testid="excel-worksheet-edit-cancel"
        onClick={onCancel}
        size="sm"
        variant="outline"
      >
        {t("worksheetEdit.cancel")}
      </Button>
      <Button
        data-testid="excel-worksheet-edit-apply"
        onClick={onApply}
        size="sm"
      >
        {t("worksheetEdit.apply")}
      </Button>
    </div>
  );
}

function Confirmation({
  prepared,
  onApply,
  onCancel,
}: Readonly<{
  prepared: PreparedWorksheetEdit;
  onApply: () => void;
  onCancel: () => void;
}>) {
  const { t } = useTranslation("excel");
  const { preview } = prepared;
  return (
    <div
      aria-label={t("worksheetEdit.confirmTitle")}
      className="space-y-2 border-t pt-3"
      data-testid="excel-worksheet-edit-confirmation"
      role="group"
    >
      <p className="text-sm font-medium">{t("worksheetEdit.confirmTitle")}</p>
      <p className="text-xs text-muted-foreground">
        {t("worksheetEdit.confirmDescription")}{" "}
        <strong>{preview.worksheetName}</strong>
      </p>
      <CellChanges prepared={prepared} />
      <EditSummary
        edit={{
          worksheetName: preview.worksheetName,
          ...(preview.columnWidths.length > 0 && {
            columnWidths: preview.columnWidths,
          }),
          ...(preview.newName !== undefined && { newName: preview.newName }),
        }}
      />
      <ConfirmationActions onApply={onApply} onCancel={onCancel} />
    </div>
  );
}

function FeedbackMessage({
  feedback,
}: Readonly<{ feedback: Feedback | null }>) {
  const { t } = useTranslation("excel");
  if (!feedback) return null;
  return (
    <p
      aria-live="polite"
      className={feedback.ok ? "text-xs" : "text-xs text-destructive"}
      data-testid="excel-worksheet-edit-result"
    >
      {feedback.ok ? (
        <>
          {t("worksheetEdit.success")} <strong>{feedback.worksheetName}</strong>
        </>
      ) : (
        t(`worksheetEdit.error.${feedback.code}`)
      )}
    </p>
  );
}

function useWorksheetEdit(edit: WorksheetEdit, editor: WorksheetEditor) {
  const masks = usePiiMasks();
  const [busy, setBusy] = useState<Busy>(null);
  const [prepared, setPrepared] = useState<PreparedWorksheetEdit | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const lock = useRef(false);
  const run = async (kind: Exclude<Busy, null>, task: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(kind);
    setFeedback(null);
    try {
      await task();
    } finally {
      setBusy(null);
      lock.current = false;
    }
  };
  const review = () =>
    run("preparing", async () => {
      const resolved = resolveWorksheetEditPii(edit, (text) =>
        resolvePiiTokens(text, masks),
      );
      if (!resolved) {
        setFeedback({ ok: false, code: "unresolved_pii" });
        return;
      }
      const result = await editor.prepare(resolved);
      if (result.ok) setPrepared(result.prepared);
      else setFeedback(result);
    });
  const apply = () => {
    if (!prepared) return;
    setPrepared(null);
    void run("applying", async () => setFeedback(await editor.apply(prepared)));
  };
  return {
    busy,
    prepared,
    feedback,
    review,
    apply,
    cancel: () => setPrepared(null),
  };
}

function EditControls({
  edit,
  editor,
}: Readonly<{ edit: WorksheetEdit; editor: WorksheetEditor }>) {
  const { t } = useTranslation("excel");
  const { busy, prepared, feedback, review, apply, cancel } = useWorksheetEdit(
    edit,
    editor,
  );
  return (
    <div className="space-y-2">
      {prepared ? (
        <Confirmation prepared={prepared} onApply={apply} onCancel={cancel} />
      ) : (
        <Button
          className="w-full"
          data-testid="excel-worksheet-edit-review"
          disabled={busy !== null}
          onClick={() => void review()}
          size="sm"
        >
          {t(busy ? `worksheetEdit.${busy}` : "worksheetEdit.review")}
        </Button>
      )}
      <FeedbackMessage feedback={feedback} />
    </div>
  );
}

function StatusCard({ text }: Readonly<{ text: string }>) {
  return (
    <div className="my-2">
      <Card data-testid="excel-worksheet-edit-status">
        <CardContent>
          <p className="text-sm text-muted-foreground">{text}</p>
        </CardContent>
      </Card>
    </div>
  );
}

export function WorksheetEditCard({
  toolUse,
  result,
  isStreaming,
  editor,
}: WorksheetEditCardProps) {
  const { t } = useTranslation("excel");
  const outcome = isStreaming ? "pending" : toolCallOutcome(result);
  const edit =
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- params may be undefined while the call streams
    outcome === "accepted" ? parseWorksheetEdit(toolUse.params ?? {}) : null;
  if (!edit) {
    return (
      <StatusCard
        text={t(
          outcome === "pending"
            ? "worksheetEdit.generating"
            : "worksheetEdit.unavailable",
        )}
      />
    );
  }
  return (
    <div className="my-2">
      <Card data-testid="excel-worksheet-edit">
        <CardHeader>
          <CardTitle className="break-all">
            <PiiText>{edit.worksheetName}</PiiText>
          </CardTitle>
          <CardDescription>{t("worksheetEdit.noChanges")}</CardDescription>
          <CardAction>
            <Badge variant="secondary">{t("worksheetEdit.badge")}</Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="space-y-3">
          <EditSummary edit={edit} />
          <EditControls edit={edit} editor={editor} />
        </CardContent>
      </Card>
    </div>
  );
}
