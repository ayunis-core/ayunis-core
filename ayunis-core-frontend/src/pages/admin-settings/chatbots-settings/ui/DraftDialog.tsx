import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  ArrowUpRight,
  MessageSquareMore,
  Plus,
  X,
} from 'lucide-react';
import { StartComposer, type StartComposerHandle } from '@ayunis/chat/composer';
import { Button } from '@ayunis/ui/components/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@ayunis/ui/components/dialog';
import { KnowledgeBaseCreateDialog } from '@/widgets/resource-create-dialog';
import { DraftReview, DiscardSetup } from './DraftReview';
import { Item } from '@ayunis/ui/components/item';
import {
  newChatbot,
  type Chatbot,
} from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import { useChatResourceSelection } from '@/widgets/chat-input';
import {
  office,
  localDocument,
  type Collection,
} from '@/pages/admin-settings/chatbots-settings/model/resources';
import { useSettingsSchema } from '@/pages/admin-settings/chatbots-settings/model/settings';
import { SkillKnowledgeBasesCard } from '@/widgets/skill-knowledge-bases-card';
import { EmptyStateHero } from '@/widgets/empty-state';

interface DraftDialogProps {
  onCreate: (draft: Chatbot, preview?: boolean) => void;
}

export function DraftDialog({ onCreate }: Readonly<DraftDialogProps>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const [open, setOpen] = useState(false);
  const [started, setStarted] = useState(false);
  const [confirm, setConfirm] = useState(false);
  function close() {
    setOpen(false);
    setStarted(false);
  }
  function changeOpen(next: boolean) {
    if (!next && started) {
      setConfirm(true);
      return;
    }
    setOpen(next);
  }
  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button size="sm" data-testid="chatbots-create">
          <Plus />
          {t('create')}
        </Button>
      </DialogTrigger>
      <DialogContent
        size="wide"
        showCloseButton={false}
        aria-describedby={undefined}
        className="h-[min(90dvh,46rem)] grid-cols-1 grid-rows-[auto_minmax(0,1fr)] max-sm:px-3 sm:w-[calc(100%-2rem)] sm:max-w-5xl"
      >
        <DraftChat
          onStart={() => setStarted(true)}
          onCreate={(draft, preview) => {
            close();
            onCreate(draft, preview);
          }}
        />
        <DiscardSetup
          open={confirm}
          onOpenChange={setConfirm}
          onDiscard={close}
        />
      </DialogContent>
    </Dialog>
  );
}

type Step = 'task' | 'name' | 'knowledge' | 'website';

function DraftChat({
  onCreate,
  onStart,
}: Readonly<DraftDialogProps & { onStart: () => void }>) {
  const [review, setReview] = useState<Chatbot>();
  const { t } = useTranslation('admin-settings-chatbots');
  const composer = useRef<StartComposerHandle>(null);
  const content = useRef<HTMLDivElement>(null);
  const [task, setTask] = useState('');
  const [name, setName] = useState('');
  const [step, setStep] = useState<Step>('task');
  const [error, setError] = useState('');
  const websiteSchema = useSettingsSchema().shape.website;
  const selection = useChatResourceSelection<Collection>();
  const [items, setItems] = useState([office]);
  function focusInput() {
    content.current?.querySelector('textarea')?.focus();
  }

  useEffect(() => {
    if (step === 'knowledge') {
      content.current
        ?.querySelector<HTMLButtonElement>('[role=switch]')
        ?.focus();
    } else {
      focusInput();
    }
  }, [step]);

  function finish(reviewFirst: boolean) {
    const input = composer.current?.getDraft();
    if (!input) return;
    const message = input.text.trim();
    const website = websiteSchema.safeParse(step === 'website' ? message : '');
    if (!website.success) {
      setError(website.error.issues[0].message);
      focusInput();
      return;
    }
    const draft = newChatbot({
      name: step === 'name' ? message : name,
      task: task || message,
      website: website.data,
    });
    const result = {
      ...draft,
      collections: [
        ...selection.attached,
        ...(input.fileNames.length
          ? [
              {
                id: crypto.randomUUID(),
                name: t('documents'),
                active: true,
                description: '',
                documents: [...new Set(input.fileNames)].map((name) =>
                  localDocument(name),
                ),
              },
            ]
          : []),
      ],
    };
    if (reviewFirst) setReview(result);
    else onCreate(result);
  }

  function answer(text: string) {
    if (!text) return;
    if (step === 'website') {
      finish(true);
      return;
    }
    if (step === 'task') {
      onStart();
      setTask(text);
      setStep('name');
    } else {
      setName(text);
      setStep('knowledge');
    }
    composer.current?.setMessage('');
  }

  if (review) {
    return <DraftReview draft={review} onCreate={onCreate} />;
  }

  const placeholder = {
    task: t('setup.describe'),
    name: t('placeholder'),
    knowledge: '',
    website: t('sourceHint'),
  }[step];

  return (
    <>
      <div className="flex items-center justify-between">
        <DialogClose asChild>
          <Button variant="ghost" size="sm">
            <X />
            {t('close')}
          </Button>
        </DialogClose>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => finish(false)}
          data-testid="bot-open-editor"
        >
          {t('setup.editor')}
          <ArrowRight />
        </Button>
      </div>
      <div className="flex min-h-0 overflow-y-auto">
        <div
          ref={content}
          className="m-auto flex w-full max-w-2xl min-w-0 flex-col gap-5 px-2 py-6"
        >
          <div className="flex flex-col items-center">
            {step === 'task' && <EmptyStateHero icon={MessageSquareMore} />}
            <DialogTitle>{t('create')}</DialogTitle>
          </div>
          {task && <SetupHistory task={task} name={name} step={step} />}
          {step === 'knowledge' && (
            <ChooseKnowledge
              items={items}
              onCreate={(collection) => {
                setItems([...items, collection]);
                selection.attach(collection);
              }}
              knowledgeBases={selection}
              onNext={() => setStep('website')}
            />
          )}
          <div hidden={step === 'knowledge'} onInput={() => setError('')}>
            <StartComposer
              ref={composer}
              config={{ layout: 'page' }}
              busy={false}
              placeholder={placeholder}
              onStop={() => setError('')}
              onStart={({ text }) => answer(text.trim())}
            />
            {error && (
              <p role="alert" className="mt-2 text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
          {step === 'task' && (
            <div className="flex flex-col">
              {(['service', 'law', 'tourism'] as const).map((topic) => (
                <Button
                  key={topic}
                  variant="ghost"
                  className="justify-between"
                  onClick={() => {
                    composer.current?.setMessage(t(`setup.${topic}.task`));
                    focusInput();
                  }}
                >
                  <span className="truncate">{t(`setup.${topic}.title`)}</span>
                  <ArrowUpRight />
                </Button>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function SetupHistory({
  task,
  name,
  step,
}: Readonly<{ task: string; name: string; step: Step }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <div role="log" className="flex flex-col gap-4 text-sm">
      <p>{t('setup.describe')}</p>
      <Answer text={task} />
      <p>{t('setup.askName')}</p>
      {name && <Answer text={name} />}
      {step === 'website' && <p>{t('setup.askWebsite')}</p>}
    </div>
  );
}

function Answer({ text }: Readonly<{ text: string }>) {
  return (
    <Item
      variant="muted"
      size="sm"
      className="max-w-[85%] self-end whitespace-pre-wrap wrap-anywhere"
    >
      {text}
    </Item>
  );
}

function ChooseKnowledge({
  items,
  onCreate,
  knowledgeBases,
  onNext,
}: Readonly<{
  items: Collection[];
  onCreate: (collection: Collection) => void;
  knowledgeBases: ReturnType<typeof useChatResourceSelection<Collection>>;
  onNext: () => void;
}>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { attached, attach, detach } = knowledgeBases;
  const ids = attached.map(({ id }) => id);
  return (
    <>
      <div className="py-1">
        <SkillKnowledgeBasesCard
          description={t('setup.askKnowledge')}
          knowledgeBases={[...items]}
          assignedIds={ids}
          onToggle={(id) => {
            const item = items.find((entry) => entry.id === id);
            if (!item) return;
            if (ids.includes(id)) detach(id);
            else attach(item);
          }}
        />
      </div>
      <div className="flex flex-wrap justify-between gap-2">
        <KnowledgeBaseCreateDialog
          onCreate={({ name, description }) =>
            Promise.resolve(
              onCreate({
                name,
                description: description ?? '',
                id: crypto.randomUUID(),
                active: true,
                documents: [],
              }),
            )
          }
        />
        <Button
          className="self-end"
          size="sm"
          variant={ids.length ? 'default' : 'ghost'}
          onClick={onNext}
          data-testid="bot-next"
        >
          {t(ids.length ? 'setup.next' : 'setup.skip')}
          <ArrowRight />
        </Button>
      </div>
    </>
  );
}
