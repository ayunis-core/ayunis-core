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
import type {
  FeatureFlagSource,
  SettableFeatureFlag,
} from '@ayunis/api-client/schemas';
import {
  toEnabled,
  toFeatureFlagSetting,
  type FeatureFlagSetting,
  type UnsetFeatureFlagSetting,
} from '@/widgets/feature-flag-setting/lib/feature-flag-setting';

interface FeatureFlagSettingItemProps {
  flag: SettableFeatureFlag;
  /** When set, it wins over every saved setting and locks the control. */
  serverSetting: boolean | null;
  /** The saved setting of this level, `null` when not set. */
  setting: boolean | null;
  unsetSetting: UnsetFeatureFlagSetting;
  enabled: boolean;
  source: FeatureFlagSource;
  /** The resulting state, in the words of this level. */
  description: string;
  onChange: (enabled: boolean | null) => void;
  disabled: boolean;
}

export default function FeatureFlagSettingItem({
  flag,
  serverSetting,
  setting,
  unsetSetting,
  enabled,
  source,
  description,
  onChange,
  disabled,
}: Readonly<FeatureFlagSettingItemProps>) {
  const { t } = useTranslation('super-admin-settings-feature-flags');
  const name = t(`flags.${flag}`);
  const settings: FeatureFlagSetting[] = [unsetSetting, 'on', 'off'];

  return (
    <Item
      variant="outline"
      size="sm"
      data-testid={`feature-flag-${flag}`}
      data-enabled={enabled}
      data-source={source}
    >
      <ItemContent>
        <ItemTitle>{name}</ItemTitle>
      </ItemContent>
      <ItemActions>
        {serverSetting === null ? (
          <Select
            value={toFeatureFlagSetting(setting, unsetSetting)}
            onValueChange={(value) =>
              onChange(toEnabled(value as FeatureFlagSetting))
            }
            disabled={disabled}
          >
            <SelectTrigger
              aria-label={name}
              data-testid={`feature-flag-${flag}-select`}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {settings.map((option) => (
                <SelectItem
                  key={option}
                  value={option}
                  data-testid={`feature-flag-option-${option}`}
                >
                  {t(`setting.${option}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <span
            className="text-muted-foreground flex items-center gap-2 text-sm"
            data-testid={`feature-flag-${flag}-locked`}
            data-server-setting={serverSetting ? 'on' : 'off'}
          >
            <Lock className="h-4 w-4" />
            {t(`serverConfig.${serverSetting ? 'on' : 'off'}`)}
          </span>
        )}
      </ItemActions>
      {/* A row of its own, so a narrow screen doesn't squeeze it next to the
          select. */}
      <ItemFooter>
        <ItemDescription>{description}</ItemDescription>
      </ItemFooter>
    </Item>
  );
}
