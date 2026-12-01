import type { ReactNode } from "react";
import { History, LogOut, MessageSquarePlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@ayunis/ui/components/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@ayunis/ui/components/tooltip";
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
      <p className="min-w-0 flex-1 truncate text-sm font-medium">Ayunis Core</p>
      {actions.map((action) => (
        <PaneHeaderAction key={action.label} {...action} />
      ))}
    </header>
  );
}

function PaneHeaderAction({
  label,
  icon,
  onClick,
  disabled,
}: Readonly<{
  label: string;
  icon: ReactNode;
  onClick: () => void;
  disabled: boolean;
}>) {
  const button = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
    >
      {icon}
    </Button>
  );
  // Reset the tooltip when the trigger switches between the button and its wrapper.
  return (
    <Tooltip key={disabled ? "disabled" : "enabled"}>
      <TooltipTrigger asChild>
        {disabled ? <span className="inline-flex">{button}</span> : button}
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={4} collisionPadding={8}>
        {label}
      </TooltipContent>
    </Tooltip>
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
