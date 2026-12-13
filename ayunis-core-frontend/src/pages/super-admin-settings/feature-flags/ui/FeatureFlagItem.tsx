import { useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemTitle,
} from '@ayunis/ui/components/item';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ayunis/ui/components/select';
import type { PlatformFeatureFlagResponseDto } from '@ayunis/api-client/schemas';
import { useSetPlatformFeatureFlag } from '@/pages/super-admin-settings/feature-flags/api/useSetPlatformFeatureFlag';
import {
  toEnabled,
  toFeatureFlagSetting,
  type FeatureFlagSetting,
} from '@/pages/super-admin-settings/feature-flags/lib/feature-flag-setting';

const SETTINGS: FeatureFlagSetting[] = ['default', 'on', 'off'];

interface FeatureFlagItemProps {
  flag: PlatformFeatureFlagResponseDto;
  /** Keeps the select from offering a setting that may be stale. */
  isRefreshing: boolean;
}

export default function FeatureFlagItem({
  flag,
  isRefreshing,
}: Readonly<FeatureFlagItemProps>) {
  const { t } = useTranslation('super-admin-settings-feature-flags');
  const { setPlatformFeatureFlag, isSaving } = useSetPlatformFeatureFlag(
    flag.flag,
  );
  const name = t(`flags.${flag.flag}`);
  const state = flag.enabled ? 'on' : 'off';

  return (
    <Item
      variant="outline"
      size="sm"
      data-testid={`feature-flag-${flag.flag}`}
      data-enabled={flag.enabled}
    >
      <ItemContent>
        <ItemTitle>{name}</ItemTitle>
      </ItemContent>
      <ItemActions>
        {flag.serverSetting === null ? (
          <Select
            value={toFeatureFlagSetting(flag.platformSetting)}
            onValueChange={(value) =>
              setPlatformFeatureFlag(toEnabled(value as FeatureFlagSetting))
            }
            disabled={isSaving || isRefreshing}
          >
            <SelectTrigger
              aria-label={name}
              data-testid={`feature-flag-${flag.flag}-select`}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SETTINGS.map((setting) => (
                <SelectItem
                  key={setting}
                  value={setting}
                  data-testid={`feature-flag-option-${setting}`}
                >
                  {t(`setting.${setting}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <span
            className="text-muted-foreground flex items-center gap-2 text-sm"
            data-testid={`feature-flag-${flag.flag}-locked`}
            data-server-setting={flag.serverSetting ? 'on' : 'off'}
          >
            <Lock className="h-4 w-4" />
            {t(`serverConfig.${flag.serverSetting ? 'on' : 'off'}`)}
          </span>
        )}
      </ItemActions>
      {/* A row of its own, so a narrow screen doesn't squeeze it next to the
          select. */}
      <ItemFooter>
        <ItemDescription>{t(`state.${state}`)}</ItemDescription>
      </ItemFooter>
    </Item>
  );
}
