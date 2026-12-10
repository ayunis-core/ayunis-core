import type { ComponentType } from 'react';
import { Brain, FolderOpen, Sparkles } from 'lucide-react';
import { Link, useLocation } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@ayunis/ui/components/sidebar';
import { ChatsSidebarGroup } from './ChatsSidebarGroup';
import { FavoritesSidebarGroup } from './FavoritesSidebarGroup';
import { OnboardingCard } from './OnboardingCard';

interface ChatAreaItem {
  title: string;
  url: string;
  icon: ComponentType;
  exact?: boolean;
  testId?: string;
}

function useChatAreaItems(): ChatAreaItem[] {
  const { t } = useTranslation('common');

  return [
    {
      title: t('sidebar.workspaces'),
      url: '/workspaces',
      icon: FolderOpen,
      exact: true,
    },
    {
      title: t('sidebar.skills'),
      url: '/skills',
      icon: Sparkles,
      testId: 'sidebar-navigation-skills',
    },
    { title: t('sidebar.knowledge'), url: '/knowledge-bases', icon: Brain },
  ];
}

/** The sub-menu of the chat area: its sections, favourites and chats. */
export function ChatSectionNav() {
  const items = useChatAreaItems();
  const { pathname } = useLocation();

  return (
    <>
      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            {items.map((item) => (
              <SidebarMenuItem key={item.url}>
                <SidebarMenuButton
                  asChild
                  isActive={
                    item.exact
                      ? pathname === item.url
                      : pathname.startsWith(item.url)
                  }
                >
                  <Link to={item.url} data-testid={item.testId}>
                    <item.icon />
                    <span>{item.title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
        <FavoritesSidebarGroup />
        <ChatsSidebarGroup />
      </SidebarContent>
      <SidebarFooter>
        <OnboardingCard />
      </SidebarFooter>
    </>
  );
}
