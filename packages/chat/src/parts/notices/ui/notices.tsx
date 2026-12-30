import {
  ProviderFaultNotice,
  UnavailableModelNotice,
} from '#/features/model-presentation/index.ts';
import { useThreadModel } from '#/parts/notices/model/use-thread-model.ts';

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
