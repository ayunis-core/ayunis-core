import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getArtifactsControllerFindOneQueryKey,
  useArtifactsControllerFindOne,
} from '@ayunis/api-client/endpoints';
import type { ToolCardProps } from '@ayunis/chat/tool-cards';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import { parseProposalReference, resolveProposal } from './proposal';

export function WordProposalCard({
  isStreaming,
  result,
  threadId,
}: ToolCardProps) {
  const { t } = useTranslation('word');
  const reference = useMemo(() => parseProposalReference(result), [result]);
  if (isStreaming) return <ProposalStatus text={t('proposal.preparing')} />;
  if (!threadId || !reference)
    return <ProposalStatus text={t('proposal.unavailable')} />;
  return <WordProposalDetail reference={reference} threadId={threadId} />;
}

function WordProposalDetail({
  reference,
  threadId,
}: Readonly<{
  reference: NonNullable<ReturnType<typeof parseProposalReference>>;
  threadId: string;
}>) {
  const { t } = useTranslation('word');
  const { artifactId, version } = reference;
  const artifact = useArtifactsControllerFindOne(artifactId, {
    query: {
      queryKey: [
        ...getArtifactsControllerFindOneQueryKey(artifactId),
        'word-proposal',
        version,
      ],
      retry: false,
    },
  });
  const proposal = useMemo(
    () => resolveProposal(reference, threadId, artifact.data),
    [artifact.data, reference, threadId],
  );
  if (artifact.isPending)
    return <ProposalStatus text={t('proposal.loading')} />;
  if (artifact.isError || !proposal)
    return <ProposalStatus text={t('proposal.unavailable')} />;

  return (
    <Card className="my-2 min-w-0" data-testid="word-proposal">
      <CardHeader>
        <CardTitle className="wrap-anywhere">{proposal.title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div
          aria-label={t('proposal.preview')}
          className="word-proposal-preview max-h-80 overflow-auto text-sm wrap-anywhere"
          role="region"
          tabIndex={0}
        >
          {proposal.preview.content}
        </div>
        {proposal.preview.truncated && (
          <p className="mt-2 text-xs text-muted-foreground">
            {t('proposal.truncated')}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function ProposalStatus({ text }: Readonly<{ text: string }>) {
  return (
    <Card className="my-2">
      <CardContent>
        <p role="status" className="text-sm text-muted-foreground">
          {text}
        </p>
      </CardContent>
    </Card>
  );
}
