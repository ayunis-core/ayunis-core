import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { MeResponseDto } from "@ayunis/api-client/schemas";
import { OfficeChatPane } from "@ayunis/office-addin/chat-pane";
import type { OfficeAddinSession } from "@ayunis/office-addin/session";
import { useWorkbookGreeting } from "@/excel/lib/use-workbook-greeting";
import { createExcelWorkbookAdapter } from "@/excel/host/workbook-adapter";
import {
  createExcelClientTools,
  createExcelToolCards,
} from "@/excel/model/chat-extensions";
import { createWorkbookSourceSnapshotRegistry } from "@/shared/model/workbook-source-snapshot";

interface PaneProps {
  readonly user: MeResponseDto;
  readonly session: OfficeAddinSession;
  readonly sessionKey: string;
}

function createWorkbookChat() {
  const workbook = createExcelWorkbookAdapter();
  const snapshots = createWorkbookSourceSnapshotRegistry();
  return {
    tools: {
      clientTools: createExcelClientTools(workbook, snapshots),
      toolCards: createExcelToolCards(workbook, snapshots),
    },
    clear: () => snapshots.clear(),
  };
}

export function ExcelChatApp(props: PaneProps) {
  const [workbook] = useState(createWorkbookChat);
  const greeting = useWorkbookGreeting();
  const { t } = useTranslation("excel");
  return (
    <OfficeChatPane
      {...props}
      testIdPrefix="excel"
      greeting={greeting}
      starterPrompts={["summarize", "categorize", "createTable"].map((key) =>
        t(`newChat.starters.${key}`),
      )}
      tools={workbook.tools}
      onSessionEnd={workbook.clear}
    />
  );
}
