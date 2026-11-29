import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { MeResponseDto } from "@ayunis/api-client/schemas";
import brandFullLight from "@ayunis/office-addin/brand-full-light.svg";
import { OfficeAddinAuthShell } from "@ayunis/office-addin/auth-shell";
import type { OfficeAddinRuntime } from "@ayunis/office-addin/runtime";
import type { OfficeAddinSession } from "@ayunis/office-addin/session";
import {
  checkExcelHostSupport,
  type ExcelHostSupport,
} from "@/excel/host/excel-host-support";

interface TaskPaneProps {
  readonly runtime: OfficeAddinRuntime;
  readonly children: (
    user: MeResponseDto,
    session: OfficeAddinSession,
  ) => ReactNode;
}

function useHostSupport() {
  const [support, setSupport] = useState<ExcelHostSupport>();
  useEffect(() => {
    let active = true;
    void checkExcelHostSupport().then((result) => {
      if (active) setSupport(result);
    });
    return () => {
      active = false;
    };
  }, []);
  return support;
}

export function TaskPane(props: TaskPaneProps) {
  const { t } = useTranslation("excel");
  const support = useHostSupport();
  if (!support) return <HostStatus message={t("pane.loading")} />;
  if (support !== "supported") {
    return <HostStatus message={t(`pane.error.${support}`)} error />;
  }
  return (
    <OfficeAddinAuthShell
      runtime={props.runtime}
      testIdPrefix="excel-pane"
      copy={{
        loading: t("pane.loading"),
        description: t("pane.description"),
        signIn: t("pane.signIn"),
        signingIn: t("pane.signingIn"),
        switchAccount: t("pane.switchAccount"),
        dialogClosed: t("pane.dialogClosed"),
        errors: {
          signInFailed: t("pane.error.signInFailed"),
          sessionExpired: t("pane.error.sessionExpired"),
          unreachable: t("pane.error.unreachable"),
          hostRequired: t("pane.error.hostRequired"),
        },
      }}
    >
      {props.children}
    </OfficeAddinAuthShell>
  );
}

function HostStatus({
  message,
  error = false,
}: Readonly<{ message: string; error?: boolean }>) {
  return (
    <main className="flex min-h-full flex-col items-center gap-6 px-6 py-10 text-center">
      <img src={brandFullLight} alt="Ayunis Core" className="h-9" />
      <p
        role={error ? "alert" : "status"}
        className={
          error ? "text-sm text-destructive" : "text-sm text-muted-foreground"
        }
      >
        {message}
      </p>
    </main>
  );
}
