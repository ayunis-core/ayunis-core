import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Copy } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import { Label } from '@ayunis/ui/components/label';
import { showError } from '@/shared/lib/toast';

interface CopyFieldProps {
  id: string;
  label: string;
  value: string;
  testId: string;
}

export function CopyField({
  id,
  label,
  value,
  testId,
}: Readonly<CopyFieldProps>) {
  const { t } = useTranslation('admin-settings-environments');
  const [isCopied, setIsCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      showError(t('setupToken.copyError'));
    }
  }

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => void handleCopy()}
          data-testid={`${testId}-copy`}
        >
          {isCopied ? (
            <Check className="h-4 w-4" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
          {isCopied ? t('setupToken.copied') : t('setupToken.copy')}
        </Button>
      </div>
      <pre
        id={id}
        className="overflow-x-auto whitespace-pre rounded-md border bg-muted p-3 font-mono text-xs"
        data-testid={testId}
      >
        {value}
      </pre>
    </div>
  );
}
