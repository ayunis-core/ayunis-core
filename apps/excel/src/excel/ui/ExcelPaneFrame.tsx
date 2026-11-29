import type { ReactNode } from "react";
import { History, LogOut, MessageSquarePlus, Sheet } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@ayunis/ui/components/button";
import type { PaneView } from "@/excel/lib/use-pane-navigation";

interface FrameProps {
  readonly view: PaneView;
  readonly error: boolean;
  readonly onDismissError: () => void;
  readonly onNewChat: () => void;
  readonly onHistory: () => void;
  readonly onSignOut: () => void;
  readonly children: ReactNode;
}

export function ExcelPaneFrame(props: FrameProps) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <PaneHeader {...props} />
      {props.error && <ErrorBanner onDismiss={props.onDismissError} />}
      <div className="relative min-h-0 flex-1">{props.children}</div>
    </div>
  );
}

function PaneHeader(props: FrameProps) {
  const { t } = useTranslation("excel");
  const actions = [
    {
      label: t("frame.newChat"),
      icon: <MessageSquarePlus />,
      onClick: props.onNewChat,
      disabled: props.view.kind === "new",
    },
    {
      label: t("frame.history"),
      icon: <History />,
      onClick: props.onHistory,
      disabled: props.view.kind === "history",
    },
    {
      label: t("frame.signOut"),
      icon: <LogOut />,
      onClick: props.onSignOut,
      disabled: false,
    },
  ];
  return (
    <header className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">Ayunis Core</p>
        <p
          className="flex items-center gap-1 truncate text-xs text-muted-foreground"
          data-testid="excel-workbook-target"
        >
          <Sheet className="h-3.5 w-3.5" aria-hidden />
          {t("frame.workbookTarget")}
        </p>
      </div>
      {actions.map((action) => (
        <Button
          key={action.label}
          type="button"
          variant="ghost"
          size="icon"
          aria-label={action.label}
          onClick={action.onClick}
          disabled={action.disabled}
        >
          {action.icon}
        </Button>
      ))}
    </header>
  );
}

function ErrorBanner({ onDismiss }: Readonly<{ onDismiss: () => void }>) {
  const { t } = useTranslation("excel");
  return (
    <div className="flex items-center justify-between gap-2 px-3 py-1">
      <p role="alert" className="text-sm text-destructive">
        {t("frame.requestFailed")}
      </p>
      <Button variant="ghost" size="sm" onClick={onDismiss}>
        {t("frame.dismiss")}
      </Button>
    </div>
  );
}
