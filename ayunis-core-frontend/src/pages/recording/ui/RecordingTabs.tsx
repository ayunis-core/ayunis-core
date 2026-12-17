import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@ayunis/ui/components/tabs';
import type { RecordingResponseDto } from '@ayunis/api-client/schemas';
import { useRecordingAudioUpload } from '@/pages/recording/hooks/useRecordingAudioUpload';
import { RecordingSummaryCard } from './RecordingSummaryCard';
import { RecordingTranscriptCard } from './RecordingTranscriptCard';

export function RecordingTabs({
  recording,
  canManage,
  configuration,
}: Readonly<{
  recording: RecordingResponseDto;
  canManage: boolean;
  configuration: ReactNode;
}>) {
  const { t } = useTranslation('recordings');
  // Held above the tabs, so an upload's progress, its template and the set
  // of minutes shown survive a tab switch.
  const audioUpload = useRecordingAudioUpload(recording, canManage);
  const [selectedSummaryId, setSelectedSummaryId] = useState<string>();

  return (
    <Tabs defaultValue="summary" className="min-h-0 w-full flex-1">
      <TabsList data-testid="recording-tabs">
        <TabsTrigger value="summary" data-testid="recording-tab-summary">
          {t('detail.tabs.summary')}
        </TabsTrigger>
        <TabsTrigger value="transcript" data-testid="recording-tab-transcript">
          {t('detail.tabs.transcript')}
        </TabsTrigger>
        <TabsTrigger
          value="configuration"
          data-testid="recording-tab-configuration"
        >
          {t('detail.tabs.configuration')}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="summary" className="flex min-h-0 flex-col">
        <RecordingSummaryCard
          recording={recording}
          canManage={canManage}
          audioUpload={audioUpload}
          selectedSummaryId={selectedSummaryId}
          onSelectSummary={setSelectedSummaryId}
        />
      </TabsContent>
      <TabsContent value="transcript" className="flex min-h-0 flex-col">
        <RecordingTranscriptCard
          recording={recording}
          canManage={canManage}
          audioUpload={audioUpload}
        />
      </TabsContent>
      {/* Stays mounted, so an unsaved name survives a look at another tab. */}
      <TabsContent
        value="configuration"
        forceMount
        className="grid min-h-0 auto-rows-max gap-4 overflow-y-auto data-[state=inactive]:hidden"
      >
        {configuration}
      </TabsContent>
    </Tabs>
  );
}
