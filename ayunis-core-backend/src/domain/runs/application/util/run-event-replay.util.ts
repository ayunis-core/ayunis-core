import type {
  RunCompactionEvent,
  RunEvent,
  RunFairUseNoticeEvent,
  RunMasksEvent,
  RunMessageEvent,
  RunSessionEvent,
  RunThreadEvent,
} from 'src/domain/runs/application/models/run-events.model';

/**
 * Keeps what a listener joining a run late needs to catch up. Message events
 * carry full snapshots and masks the full dictionary, so the latest of each
 * stands in for everything before it. A compaction is kept only while it
 * runs, so a late listener shows the compacting status only then. Notices
 * (integration warnings, the fair-use notice) are kept so a late listener
 * learns why the run looks the way it does.
 */
export class RunEventReplay {
  private start?: RunSessionEvent;
  private masks?: RunMasksEvent;
  private title?: RunThreadEvent;
  private compaction?: RunCompactionEvent;
  private fairUseNotice?: RunFairUseNoticeEvent;
  private readonly messages = new Map<string, RunMessageEvent>();
  private readonly warnings = new Map<string, RunEvent>();
  private readonly endings: RunEvent[] = [];

  record(event: RunEvent): void {
    switch (event.type) {
      case 'session':
        this.recordSession(event);
        return;
      case 'masks':
        this.masks = event;
        return;
      case 'thread':
        this.title = event;
        return;
      case 'message':
        this.messages.set(event.message.id, event);
        return;
      case 'integration_warning':
        this.warnings.set(event.integrationId, event);
        return;
      case 'fair_use_notice':
        this.fairUseNotice = event;
        return;
      case 'compaction':
        this.recordCompaction(event);
        return;
      case 'error':
        this.endings.push(event);
        return;
    }
  }

  private recordSession(event: RunSessionEvent): void {
    if (event.streaming) this.start ??= event;
    else this.endings.push(event);
  }

  private recordCompaction(event: RunCompactionEvent): void {
    this.compaction = event.status === 'started' ? event : undefined;
  }

  /** Masks come before messages so the client can resolve their tokens. */
  events(): RunEvent[] {
    return [
      ...(this.start ? [this.start] : []),
      ...(this.masks ? [this.masks] : []),
      ...(this.title ? [this.title] : []),
      ...this.warnings.values(),
      ...(this.fairUseNotice ? [this.fairUseNotice] : []),
      ...this.messages.values(),
      ...(this.compaction ? [this.compaction] : []),
      ...this.endings,
    ];
  }
}
