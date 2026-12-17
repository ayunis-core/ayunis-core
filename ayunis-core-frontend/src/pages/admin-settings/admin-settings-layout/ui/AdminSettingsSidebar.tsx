import {
  User,
  Users,
  Brain,
  Coins,
  Plug,
  BarChart3,
  Shield,
  FileText,
  Key,
  KeyRound,
  ShieldCheck,
  MessageSquareText,
  MessageSquareMore,
  Trash2,
  GraduationCap,
  Landmark,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  SettingsSidebarWidget,
  type SidebarMenuGroup,
} from '@/widgets/settings-sidebar/ui/SettingsSidebarWidget';
import { useIsAcademyAddonActive } from '@/features/academy';
import { useIsFeatureEnabled } from '@/features/feature-toggles';
import { useHasCreditBudget } from '@/features/credit-limits';
import { MeResponseDtoRole } from '@ayunis/api-client';
import {
  allowedSettingsSections,
  useAuthorization,
} from '@/features/permissions';

export function AdminSettingsSidebar() {
  const { t } = useTranslation('admin-settings-layout');
  const academyAddonActive = useIsAcademyAddonActive();
  const isOparlEnabled = useIsFeatureEnabled('oparlEnabled');
  const authorization = useAuthorization();
  const hasCreditBudget = useHasCreditBudget(
    authorization.hasRole(MeResponseDtoRole.admin),
  );
  const allowedSections = allowedSettingsSections(authorization);
  const canSee = (to: string) =>
    allowedSections.some((path) => to.startsWith(path));

  const groups: SidebarMenuGroup[] = [
    {
      labelKey: 'groups.membersAccess',
      items: [
        {
          to: '/admin-settings/users',
          icon: <User />,
          label: t('layout.users'),
        },
        {
          to: '/admin-settings/teams',
          icon: <Users />,
          label: t('layout.teams'),
        },
        {
          to: '/admin-settings/roles',
          icon: <KeyRound />,
          label: t('layout.roles'),
        },
        {
          to: '/admin-settings/api-keys',
          icon: <Key />,
          label: t('layout.apiKeys'),
        },
      ],
    },
    {
      labelKey: 'groups.aiAssistant',
      items: [
        {
          to: '/admin-settings/models',
          icon: <Brain />,
          label: t('layout.models'),
        },
        ...(hasCreditBudget
          ? [
              {
                to: '/admin-settings/credit-limits' as const,
                icon: <Coins />,
                label: t('layout.creditLimits'),
              },
            ]
          : []),
        {
          to: '/admin-settings/integrations',
          icon: <Plug />,
          label: t('layout.integrations'),
        },
        {
          to: '/admin-settings/chatbots',
          icon: <MessageSquareMore />,
          label: t('layout.chatbots'),
        },
        {
          to: '/admin-settings/instructions',
          icon: <MessageSquareText />,
          label: t('layout.instructions'),
        },
        {
          to: '/admin-settings/letterheads',
          icon: <FileText />,
          label: t('layout.documents'),
        },
        ...(isOparlEnabled
          ? [
              {
                to: '/admin-settings/oparl' as const,
                testId: 'admin-settings-nav-oparl',
                icon: <Landmark />,
                label: t('layout.oparl'),
              },
            ]
          : []),
      ],
    },
    {
      labelKey: 'groups.privacyCompliance',
      items: [
        {
          to: '/admin-settings/security',
          icon: <Shield />,
          label: t('layout.security'),
        },
        {
          to: '/admin-settings/anonymization',
          icon: <ShieldCheck />,
          label: t('layout.anonymization'),
        },
        {
          to: '/admin-settings/retention',
          icon: <Trash2 />,
          label: t('layout.retention'),
        },
        ...(academyAddonActive
          ? [
              {
                to: '/admin-settings/academy' as const,
                icon: <GraduationCap />,
                label: t('layout.academy'),
              },
            ]
          : []),
      ],
    },
    {
      labelKey: 'groups.analytics',
      items: [
        {
          to: '/admin-settings/usage',
          icon: <BarChart3 />,
          label: t('layout.usage'),
        },
      ],
    },
  ];

  const visibleGroups = groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => canSee(item.to)),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <SettingsSidebarWidget
      translationNamespace="admin-settings-layout"
      groups={visibleGroups}
    />
  );
}
