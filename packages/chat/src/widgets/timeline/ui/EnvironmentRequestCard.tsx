import type { LucideIcon } from 'lucide-react';
import { FilePen, FileText, Server, Terminal, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@ayunis/ui/components/item';
import type {
  EnvironmentOffersDto,
  ToolUseMessageContentResponseDto as ToolUseMessageContent,
} from '@ayunis/api-client/schemas';
import type { ToolCallDecision } from '@ayunis/api-client/schemas';
import {
  type AccessibleEnvironmentLookup,
  useAccessibleEnvironment,
} from '#/widgets/timeline/api/use-accessible-environment.ts';
import { requestedEnvironment } from '#/widgets/timeline/lib/requested-environment.ts';
import { useToolCallConfirmation } from '#/widgets/timeline/model/tool-call-confirmation.ts';
import {
  DecisionActions,
  DecisionBadge,
  useConfirmationState,
} from './tool-call-decision';

const OFFERS: readonly (readonly [keyof EnvironmentOffersDto, LucideIcon])[] = [
  ['readFiles', FileText],
  ['changeFiles', FilePen],
  ['runCommands', Terminal],
  ['useTools', Wrench],
];

interface EnvironmentRequestCardProps {
  toolUse: ToolUseMessageContent;
  /** Present once the call has a result. */
  result?: string;
  decision?: ToolCallDecision;
}

/**
 * The AI asks to use a remote environment in this chat. The user allows it
 * for this chat only, so the card never offers "Always allow", and only once
 * it shows what the environment offers.
 */
export default function EnvironmentRequestCard({
  toolUse,
  result,
  decision,
}: Readonly<EnvironmentRequestCardProps>) {
  const { t } = useTranslation('chat');
  const { canDecide } = useToolCallConfirmation();
  const { shownDecision, state } = useConfirmationState(
    toolUse.id,
    result,
    decision,
  );
  const requested = requestedEnvironment(toolUse.params);
  const lookup = useAccessibleEnvironment(requested);

  return (
    <Item
      variant="outline"
      className="my-2 w-full"
      data-testid="environment-request"
      data-tool-call-id={toolUse.id}
      data-state={state}
    >
      <ItemMedia variant="icon">
        <Server />
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemDescription>{t('chat.environmentRequest.label')}</ItemDescription>
        <ItemTitle data-testid="environment-request-name">
          {requested?.name}
        </ItemTitle>
      </ItemContent>
      {shownDecision && (
        <ItemActions>
          <DecisionBadge decision={shownDecision} />
        </ItemActions>
      )}
      <div className="basis-full space-y-2 text-sm text-muted-foreground">
        <p>{t('chat.environmentRequest.intro')}</p>
        <EnvironmentDetails lookup={lookup} />
      </div>
      {state === 'pending' && canDecide && (
        <DecisionActions
          toolCallId={toolUse.id}
          offerAlwaysAllow={false}
          canConfirm={lookup.status === 'found'}
        />
      )}
    </Item>
  );
}

function EnvironmentDetails({
  lookup,
}: Readonly<{ lookup: AccessibleEnvironmentLookup }>) {
  const { t } = useTranslation('chat');
  if (lookup.status === 'found') {
    return <Offers offers={lookup.environment.offers} />;
  }
  if (lookup.status === 'unavailable') {
    return (
      <p data-testid="environment-request-unavailable">
        {t('chat.environmentRequest.unavailable')}
      </p>
    );
  }
  return null;
}

function Offers({ offers }: Readonly<{ offers: EnvironmentOffersDto }>) {
  const { t } = useTranslation('chat');
  const offered = OFFERS.filter(([key]) => offers[key]);
  if (offered.length === 0) return null;
  return (
    <div>
      <p>{t('chat.environmentRequest.offersIntro')}</p>
      <ul className="mt-1 space-y-1" data-testid="environment-request-offers">
        {offered.map(([key, Icon]) => (
          <li
            key={key}
            className="flex items-center gap-2 text-foreground"
            data-offer={key}
          >
            <Icon className="size-4 shrink-0" />
            {t(`chat.environmentRequest.offers.${key}`)}
          </li>
        ))}
      </ul>
    </div>
  );
}
