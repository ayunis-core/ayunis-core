import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@ayunis/ui/components/badge';
import { Button } from '@ayunis/ui/components/button';
import { Checkbox } from '@ayunis/ui/components/checkbox';
import { Label } from '@ayunis/ui/components/label';
import { ItemFooter } from '@ayunis/ui/components/item';
import type { ToolCallDecision } from '@ayunis/api-client/schemas';
import { useToolCallConfirmation } from '#/widgets/timeline/model/tool-call-confirmation.ts';

type ConfirmationState = ToolCallDecision | 'pending' | 'answered';

/**
 * The decision a confirmation card shows: the recorded one, else the one the
 * user made that is not sent yet, else whether the call still waits.
 */
export function useConfirmationState(
  toolCallId: string,
  result: string | undefined,
  decision: ToolCallDecision | undefined,
): { shownDecision?: ToolCallDecision; state: ConfirmationState } {
  const { decisionFor } = useToolCallConfirmation();
  const shownDecision =
    decision ?? pendingDecision(decisionFor(toolCallId)?.approved);
  const state =
    shownDecision ?? (result === undefined ? 'pending' : 'answered');
  return { shownDecision, state };
}

function pendingDecision(
  approved: boolean | undefined,
): ToolCallDecision | undefined {
  if (approved === undefined) return undefined;
  return approved ? 'confirmed' : 'rejected';
}

export function DecisionBadge({
  decision,
}: Readonly<{ decision: ToolCallDecision }>) {
  const { t } = useTranslation('chat');
  return (
    <Badge
      variant={decision === 'confirmed' ? 'secondary' : 'outline'}
      data-testid="tool-confirmation-decision"
    >
      {decision === 'confirmed'
        ? t('chat.toolConfirmation.confirmed')
        : t('chat.toolConfirmation.rejected')}
    </Badge>
  );
}

/**
 * Confirm and reject; "Always allow" only where `offerAlwaysAllow` is set.
 * Confirm stays disabled while `canConfirm` is false.
 */
export function DecisionActions({
  toolCallId,
  offerAlwaysAllow,
  canConfirm = true,
}: Readonly<{
  toolCallId: string;
  offerAlwaysAllow: boolean;
  canConfirm?: boolean;
}>) {
  const { t } = useTranslation('chat');
  const { decide } = useToolCallConfirmation();
  const [alwaysAllow, setAlwaysAllow] = useState(false);

  return (
    <ItemFooter className="flex-wrap">
      {offerAlwaysAllow && (
        <AlwaysAllowCheckbox checked={alwaysAllow} onChange={setAlwaysAllow} />
      )}
      <div className="ml-auto flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            decide({ toolCallId, approved: false, alwaysAllow: false })
          }
          data-testid="tool-confirmation-reject"
        >
          {t('chat.toolConfirmation.reject')}
        </Button>
        <Button
          size="sm"
          disabled={!canConfirm}
          onClick={() =>
            decide({
              toolCallId,
              approved: true,
              alwaysAllow: offerAlwaysAllow && alwaysAllow,
            })
          }
          data-testid="tool-confirmation-confirm"
        >
          {t('chat.toolConfirmation.confirm')}
        </Button>
      </div>
    </ItemFooter>
  );
}

function AlwaysAllowCheckbox({
  checked,
  onChange,
}: Readonly<{ checked: boolean; onChange: (checked: boolean) => void }>) {
  const { t } = useTranslation('chat');
  const checkboxId = useId();
  return (
    <div className="flex items-center gap-2">
      <Checkbox
        id={checkboxId}
        checked={checked}
        onCheckedChange={(value) => onChange(value === true)}
        data-testid="tool-confirmation-always-allow"
      />
      <Label htmlFor={checkboxId}>
        {t('chat.toolConfirmation.alwaysAllow')}
      </Label>
    </div>
  );
}
