import {
  AcademyGateNotice,
  ProviderFaultNotice,
  UnavailableModelNotice,
} from '#/features/model-presentation/index.ts';
import { useComposerEnvironment } from '#/engine/index.ts';
import { useThreadModel } from '#/parts/notices/model/use-thread-model.ts';

export { Outlet } from './notice-outlet';

/** Warns that the thread's model currently has a fault at its provider. */
export function ProviderFault({ className }: Readonly<{ className?: string }>) {
  const { model } = useThreadModel();
  if (!model?.hasProviderFault) return null;
  return (
    <ProviderFaultNotice className={className} modelName={model.displayName} />
  );
}

/**
 * Explains that the thread's model is no longer available and offers a new
 * chat instead, since the thread can't take another message.
 */
export function UnavailableModel({
  className,
  onNewChat,
}: Readonly<{ className?: string; onNewChat: () => void }>) {
  const { unavailable } = useThreadModel();
  if (!unavailable) return null;
  return <UnavailableModelNotice className={className} onNewChat={onNewChat} />;
}

/**
 * Says that the user needs the academy certificate before they can send,
 * with a way to the academy when `onOpenAcademy` is given.
 */
export function AcademyGate({
  className,
  onOpenAcademy,
}: Readonly<{ className?: string; onOpenAcademy?: () => void }>) {
  const { academyGated } = useComposerEnvironment();
  if (!academyGated) return null;
  return (
    <AcademyGateNotice className={className} onOpenAcademy={onOpenAcademy} />
  );
}
