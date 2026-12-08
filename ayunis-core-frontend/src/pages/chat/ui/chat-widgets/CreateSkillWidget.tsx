import { useState, useEffect } from 'react';
import type { ToolUseMessageContent } from '@/pages/chat/model/openapi';
import { useTranslation } from 'react-i18next';
import { Label } from '@ayunis/ui/components/label';
import { Input } from '@ayunis/ui/components/input';
import { Textarea } from '@ayunis/ui/components/textarea';
import { Button } from '@ayunis/ui/components/button';
import { Switch } from '@ayunis/ui/components/switch';
import { cn } from '@ayunis/ui/lib/cn';
import { useThreadWorkspaceId } from '@/pages/chat/api/useThreadWorkspaceId';
import { useCreateSkillFromChat } from '@/pages/chat/api/useCreateSkillFromChat';
import {
  reportedOutcome,
  useCardOutcome,
} from '@/pages/chat/ui/chat-widgets/useCardOutcome';

export default function CreateSkillWidget({
  content,
  isStreaming = false,
  threadId,
  result,
}: Readonly<{
  content: ToolUseMessageContent;
  isStreaming?: boolean;
  threadId?: string;
  /** The call's result; none while it waits for the user to confirm. */
  result?: string;
}>) {
  const { t } = useTranslation('chat');
  const workspaceId = useThreadWorkspaceId(threadId);

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- content.params may be undefined during streaming even if typed as required
  const params = (content.params || {}) as {
    name?: string;
    short_description?: string;
    instructions?: string;
    is_active?: boolean;
  };

  const [name, setName] = useState<string>(params.name ?? '');
  const [shortDescription, setShortDescription] = useState<string>(
    params.short_description ?? '',
  );
  const [instructions, setInstructions] = useState<string>(
    params.instructions ?? '',
  );
  const [isActive, setIsActive] = useState<boolean>(params.is_active !== false);
  const [created, setCreated] = useState(
    () => reportedOutcome(result) === 'created',
  );
  const outcome = useCardOutcome(content, result);
  const mutation = useCreateSkillFromChat({
    threadId,
    workspaceId,
    onCreated: () => {
      setCreated(true);
      outcome.report('created', name);
    },
  });

  // Update state when params change (for streaming updates)
  useEffect(() => {
    const updateWidget = () => {
      setName(params.name ?? '');
      setShortDescription(params.short_description ?? '');
      setInstructions(params.instructions ?? '');
      setIsActive(params.is_active !== false);
    };
    updateWidget();
  }, [
    params.name,
    params.short_description,
    params.instructions,
    params.is_active,
    content.id,
  ]);

  const isValid = name.trim().length > 0 && instructions.trim().length > 0;

  return (
    <div
      className="my-2 space-y-4 w-full"
      key={`${content.name}-${content.id}`}
    >
      <div className="space-y-2 w-full">
        <Label
          htmlFor={`create-skill-name-${content.id}`}
          className={cn(isStreaming && 'animate-pulse')}
        >
          {t('chat.tools.create_skill.name')}
        </Label>
        <Input
          className={cn('w-full', isStreaming && 'animate-pulse')}
          id={`create-skill-name-${content.id}`}
          placeholder={t('chat.tools.create_skill.namePlaceholder')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={created}
        />
      </div>

      <div className="space-y-2 w-full">
        <Label
          htmlFor={`create-skill-description-${content.id}`}
          className={cn(isStreaming && 'animate-pulse')}
        >
          {t('chat.tools.create_skill.shortDescription')}
        </Label>
        <Input
          className={cn('w-full', isStreaming && 'animate-pulse')}
          id={`create-skill-description-${content.id}`}
          placeholder={t('chat.tools.create_skill.shortDescriptionPlaceholder')}
          value={shortDescription}
          onChange={(e) => setShortDescription(e.target.value)}
          disabled={created}
        />
      </div>

      <div className="space-y-2 w-full">
        <Label
          htmlFor={`create-skill-instructions-${content.id}`}
          className={cn(isStreaming && 'animate-pulse')}
        >
          {t('chat.tools.create_skill.instructions')}
        </Label>
        <Textarea
          id={`create-skill-instructions-${content.id}`}
          placeholder={t('chat.tools.create_skill.instructionsPlaceholder')}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          className={cn('h-40', isStreaming && 'animate-pulse')}
          disabled={created}
        />
      </div>

      <div className="flex items-center gap-2">
        <Switch
          id={`create-skill-active-${content.id}`}
          checked={isActive}
          onCheckedChange={setIsActive}
          disabled={created}
          className={cn(isStreaming && 'animate-pulse')}
        />
        <Label
          htmlFor={`create-skill-active-${content.id}`}
          className={cn(isStreaming && 'animate-pulse')}
        >
          {t('chat.tools.create_skill.active')}
        </Label>
      </div>

      <div className="w-full flex gap-2">
        <Button
          onClick={() =>
            mutation.mutate({ name, shortDescription, instructions, isActive })
          }
          disabled={
            !isValid || mutation.isPending || created || !outcome.canConfirm
          }
          className={cn(isStreaming && 'animate-pulse')}
        >
          {created
            ? t('chat.tools.create_skill.created')
            : t('chat.tools.create_skill.create')}
        </Button>
      </div>
    </div>
  );
}
