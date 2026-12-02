import { useTranslation } from "react-i18next";
import { PiiText, resolvePiiTokens, usePiiMasks } from "@ayunis/chat/markdown";
import type { ToolCardProps } from "@ayunis/chat/tool-cards";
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
import type {
  PreparedWorksheetDeletion,
  WorksheetDeleteErrorCode,
  WorksheetDeleter,
} from "@/features/worksheet-edit/lib/worksheet-deleter";
import {
  resolveWorksheetName,
  toolCallOutcome,
  worksheetToDelete,
} from "@/features/worksheet-edit/model/worksheet-edit";
import { useReviewedChange } from "@/features/worksheet-edit/ui/use-reviewed-change";
import { WorksheetChangeStatus } from "@/features/worksheet-edit/ui/WorksheetChangeStatus";

export interface WorksheetDeleteCardProps extends ToolCardProps {
  readonly deleter: WorksheetDeleter;
}

type Feedback =
  | { readonly ok: true; readonly worksheetName: string }
  | {
      readonly ok: false;
      readonly code: WorksheetDeleteErrorCode | "unresolved_pii";
    };

function DeleteActions({
  onApply,
  onCancel,
}: Readonly<{ onApply: () => void; onCancel: () => void }>) {
  const { t } = useTranslation("excel");
  return (
    <div className="flex items-center justify-end gap-2">
      <Button
        data-testid="excel-worksheet-delete-cancel"
        onClick={onCancel}
        size="sm"
        variant="outline"
      >
        {t("worksheetDelete.cancel")}
      </Button>
      <Button
        data-testid="excel-worksheet-delete-apply"
        onClick={onApply}
        size="sm"
        variant="destructive"
      >
        {t("worksheetDelete.apply")}
      </Button>
    </div>
  );
}

function Confirmation({
  prepared,
  onApply,
  onCancel,
}: Readonly<{
  prepared: PreparedWorksheetDeletion;
  onApply: () => void;
  onCancel: () => void;
}>) {
  const { t } = useTranslation("excel");
  return (
    <div
      aria-label={t("worksheetDelete.confirmTitle")}
      className="space-y-2 border-t pt-3"
      data-testid="excel-worksheet-delete-confirmation"
      role="group"
    >
      <p className="text-sm font-medium">{t("worksheetDelete.confirmTitle")}</p>
      <strong
        className="block break-all text-sm"
        data-testid="excel-worksheet-delete-target"
      >
        {prepared.worksheetName}
      </strong>
      <p className="text-xs" data-testid="excel-worksheet-delete-contents">
        {prepared.usedAddress
          ? t("worksheetDelete.contents", { address: prepared.usedAddress })
          : t("worksheetDelete.empty")}
      </p>
      <p className="text-xs text-muted-foreground">
        {t("worksheetDelete.confirmDescription")}
      </p>
      <DeleteActions onApply={onApply} onCancel={onCancel} />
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
      data-testid="excel-worksheet-delete-result"
    >
      {feedback.ok ? (
        <>
          {t("worksheetDelete.success")}{" "}
          <strong>{feedback.worksheetName}</strong>
        </>
      ) : (
        t(`worksheetDelete.error.${feedback.code}`)
      )}
    </p>
  );
}

function useWorksheetDeletion(name: string, deleter: WorksheetDeleter) {
  const masks = usePiiMasks();
  return useReviewedChange<PreparedWorksheetDeletion, Feedback>(
    async () => {
      const resolved = resolveWorksheetName(name, (text) =>
        resolvePiiTokens(text, masks),
      );
      if (!resolved) return { feedback: { ok: false, code: "unresolved_pii" } };
      const result = await deleter.prepare(resolved);
      return result.ok ? { prepared: result.prepared } : { feedback: result };
    },
    (prepared) => deleter.apply(prepared),
  );
}

function DeleteControls({
  name,
  deleter,
}: Readonly<{ name: string; deleter: WorksheetDeleter }>) {
  const { t } = useTranslation("excel");
  const { busy, prepared, feedback, review, apply, cancel } =
    useWorksheetDeletion(name, deleter);
  return (
    <div className="space-y-2">
      {prepared ? (
        <Confirmation prepared={prepared} onApply={apply} onCancel={cancel} />
      ) : (
        <Button
          className="w-full"
          data-testid="excel-worksheet-delete-review"
          disabled={busy !== null}
          onClick={() => void review()}
          size="sm"
          variant="outline"
        >
          {t(busy ? `worksheetDelete.${busy}` : "worksheetDelete.review")}
        </Button>
      )}
      <FeedbackMessage feedback={feedback} />
    </div>
  );
}

export function WorksheetDeleteCard({
  toolUse,
  result,
  isStreaming,
  deleter,
}: WorksheetDeleteCardProps) {
  const { t } = useTranslation("excel");
  const outcome = isStreaming ? "pending" : toolCallOutcome(result);
  const name =
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- params may be undefined while the call streams
    outcome === "accepted" ? worksheetToDelete(toolUse.params ?? {}) : null;
  if (!name) {
    return (
      <WorksheetChangeStatus
        testId="excel-worksheet-delete-status"
        text={t(
          outcome === "pending"
            ? "worksheetDelete.generating"
            : "worksheetDelete.unavailable",
        )}
      />
    );
  }
  return (
    <div className="my-2">
      <Card data-testid="excel-worksheet-delete">
        <CardHeader>
          <CardTitle className="break-all">
            <PiiText>{name}</PiiText>
          </CardTitle>
          <CardDescription>{t("worksheetDelete.noChanges")}</CardDescription>
          <CardAction>
            <Badge variant="secondary">{t("worksheetDelete.badge")}</Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          <DeleteControls name={name} deleter={deleter} />
        </CardContent>
      </Card>
    </div>
  );
}
