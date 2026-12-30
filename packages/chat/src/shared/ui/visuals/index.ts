import type { ComponentType } from 'react';
import type { Components } from 'react-markdown';
import type { VisualElementName } from '@ayunis/visual-answers';
import type { VisualProps } from './visual-element';
import { VisualCard, VisualColumn, VisualColumns } from './VisualCard';
import { VisualButton, VisualButtons } from './VisualButton';
import { VisualChart, VisualChartData } from './VisualChart';
import {
  VisualCheck,
  VisualCheckItem,
  VisualChecklist,
} from './VisualChecklist';
import {
  VisualItem,
  VisualItemContent,
  VisualItemLabel,
  VisualItems,
  VisualItemText,
  VisualItemTitle,
  VisualList,
  VisualSkeleton,
} from './VisualList';
import {
  VisualBadge,
  VisualBadges,
  VisualBody,
  VisualHeader,
  VisualTitle,
} from './visual-parts';
import { VisualFlowchart } from './VisualFlowchart';
import { VisualProgress } from './VisualProgress';
import {
  VisualSchedule,
  VisualScheduleBar,
  VisualScheduleGap,
  VisualScheduleGroup,
  VisualScheduleName,
  VisualSchedulePeriod,
  VisualSchedulePeriods,
  VisualScheduleSpan,
  VisualScheduleTable,
  VisualScheduleTrack,
} from './VisualSchedule';

const COMPONENTS: {
  readonly [Name in VisualElementName]: ComponentType<VisualProps<Name>>;
} = {
  'visual-card': VisualCard,
  'visual-columns': VisualColumns,
  'visual-column': VisualColumn,
  'visual-list': VisualList,
  'visual-header': VisualHeader,
  'visual-title': VisualTitle,
  'visual-body': VisualBody,
  'visual-items': VisualItems,
  'visual-item': VisualItem,
  'visual-item-label': VisualItemLabel,
  'visual-item-content': VisualItemContent,
  'visual-item-title': VisualItemTitle,
  'visual-item-text': VisualItemText,
  'visual-checklist': VisualChecklist,
  'visual-check-item': VisualCheckItem,
  'visual-check': VisualCheck,
  'visual-badges': VisualBadges,
  'visual-badge': VisualBadge,
  'visual-progress': VisualProgress,
  'visual-buttons': VisualButtons,
  'visual-button': VisualButton,
  'visual-chart': VisualChart,
  'visual-chart-data': VisualChartData,
  'visual-schedule': VisualSchedule,
  'visual-schedule-table': VisualScheduleTable,
  'visual-schedule-periods': VisualSchedulePeriods,
  'visual-schedule-period': VisualSchedulePeriod,
  'visual-schedule-group': VisualScheduleGroup,
  'visual-schedule-track': VisualScheduleTrack,
  'visual-schedule-name': VisualScheduleName,
  'visual-schedule-bar': VisualScheduleBar,
  'visual-schedule-span': VisualScheduleSpan,
  'visual-schedule-gap': VisualScheduleGap,
  'visual-flowchart': VisualFlowchart,
  'visual-skeleton': VisualSkeleton,
};

/** The visuals' elements as react-markdown components. */
export const VISUAL_COMPONENTS = COMPONENTS as Components;
