import { Button } from '@ayunis/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import { Label } from '@ayunis/ui/components/label';
import { Bot } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from '@tanstack/react-router';
import { MarketplaceEntryIcon } from '@/features/marketplace';
import {
  OwnerSelect,
  type CreationOwnerSelection,
  type OwnerOption,
} from '@/features/resource-ownership';
import type { MarketplaceSkillResponseDto } from '@/pages/install/api/useFetchMarketplaceSkill';

interface InstallSkillCardProps {
  skill: MarketplaceSkillResponseDto;
  ownerOptions: OwnerOption<CreationOwnerSelection>[];
  ownerKey: string;
  onOwnerChange: (key: string) => void;
  onInstall: () => void;
  isInstalling: boolean;
  isOwnerChoiceLoading: boolean;
}

export function InstallSkillCard({
  skill,
  ownerOptions,
  ownerKey,
  onOwnerChange,
  onInstall,
  isInstalling,
  isOwnerChoiceLoading,
}: Readonly<InstallSkillCardProps>) {
  const { t } = useTranslation(['install', 'ownership']);
  const owner = ownerOptions.find((option) => option.key === ownerKey);
  const isShared = !!owner && owner.selection.ownerType !== 'personal';

  return (
    <Card className="w-full max-w-lg">
      <CardHeader className="text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
          <MarketplaceEntryIcon
            iconName={skill.iconName}
            fallback={Bot}
            className="h-8 w-8 text-primary"
          />
        </div>
        <CardTitle className="text-xl">{skill.name}</CardTitle>
        <CardDescription>{skill.shortDescription}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {ownerOptions.length > 1 && (
          <div className="grid gap-2">
            <Label htmlFor="install-skill-owner">
              {t('owner.label', { ns: 'ownership' })}
            </Label>
            <OwnerSelect
              id="install-skill-owner"
              options={ownerOptions}
              value={ownerKey}
              onValueChange={onOwnerChange}
              grouped
              testId="install-skill-owner"
            />
          </div>
        )}
        <div className="rounded-md bg-muted/50 p-4">
          <p className="text-sm text-muted-foreground">
            {isShared
              ? t('detail.installNoteShared', { owner: owner.label })
              : t('detail.installNote')}
          </p>
        </div>
      </CardContent>

      <CardFooter className="flex gap-3">
        <Button variant="outline" className="flex-1" asChild>
          <Link to="/skills">{t('action.cancel')}</Link>
        </Button>
        <Button
          type="button"
          className="flex-1"
          disabled={isInstalling || isOwnerChoiceLoading}
          data-testid="install-skill-confirm"
          onClick={onInstall}
        >
          {isInstalling ? t('action.installing') : t('action.install')}
        </Button>
      </CardFooter>
    </Card>
  );
}
