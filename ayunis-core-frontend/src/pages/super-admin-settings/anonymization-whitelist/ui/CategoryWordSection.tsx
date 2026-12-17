import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import { Input } from '@ayunis/ui/components/input';
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemTitle,
} from '@ayunis/ui/components/item';
import type {
  GlobalPiiWhitelistWordDto,
  PiiCategory,
} from '@ayunis/api-client';
import { useAddGlobalWhitelistWords } from '@/pages/super-admin-settings/anonymization-whitelist/api/useAddGlobalWhitelistWords';
import { useDeleteGlobalWhitelistWord } from '@/pages/super-admin-settings/anonymization-whitelist/api/useDeleteGlobalWhitelistWord';
import { parseWordsInput } from '@/pages/super-admin-settings/anonymization-whitelist/lib/parse-words-input';

interface CategoryWordSectionProps {
  readonly category: PiiCategory;
  readonly words: GlobalPiiWhitelistWordDto[];
}

export function CategoryWordSection({
  category,
  words,
}: CategoryWordSectionProps) {
  const { t, i18n } = useTranslation('super-admin-settings-anonymization');
  const [input, setInput] = useState('');
  const { addWords, isPending: isAdding } = useAddGlobalWhitelistWords();
  const { deleteWord, isPending: isDeleting } = useDeleteGlobalWhitelistWord();
  const parsedWords = parseWordsInput(input);

  function handleAdd() {
    if (parsedWords.length === 0) {
      return;
    }
    addWords({ category, words: parsedWords, onSuccess: () => setInput('') });
  }

  function formatAudit(word: GlobalPiiWhitelistWordDto): string {
    const date = new Date(word.createdAt).toLocaleDateString(i18n.language);
    return word.createdByEmail
      ? t('words.addedByOn', { email: word.createdByEmail, date })
      : t('words.addedOn', { date });
  }

  return (
    <Item variant="outline">
      <ItemContent>
        <ItemTitle>{t(`categories.${category}.label`)}</ItemTitle>
        <ItemDescription>
          {t(`categories.${category}.description`)}
        </ItemDescription>
      </ItemContent>
      <ItemFooter>
        <div className="w-full space-y-2">
          {words.length > 0 && (
            <ul className="space-y-1">
              {words.map((word) => (
                <li
                  key={word.id}
                  data-testid="whitelist-word-item"
                  className="flex items-center justify-between rounded-md border px-3 py-1.5"
                >
                  <div className="flex min-w-0 items-baseline gap-3">
                    <span className="truncate text-sm font-medium">
                      {word.word}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {formatAudit(word)}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('words.deleteLabel', { word: word.word })}
                    disabled={isDeleting}
                    onClick={() => deleteWord(word.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              handleAdd();
            }}
          >
            <Input
              value={input}
              placeholder={t('add.placeholder')}
              aria-label={t('add.label', {
                category: t(`categories.${category}.label`),
              })}
              disabled={isAdding}
              data-testid={`whitelist-word-input-${category}`}
              onChange={(event) => setInput(event.target.value)}
            />
            <Button
              type="submit"
              variant="secondary"
              data-testid={`whitelist-word-submit-${category}`}
              disabled={isAdding || parsedWords.length === 0}
            >
              <Plus className="h-4 w-4" />
              {t('add.button')}
            </Button>
          </form>
        </div>
      </ItemFooter>
    </Item>
  );
}
