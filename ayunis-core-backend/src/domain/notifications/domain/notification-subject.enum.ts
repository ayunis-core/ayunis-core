/**
 * What a notification links to. Each subject has its own subclass with its
 * own link columns; `NotificationType` is the inbox category instead.
 */
export enum NotificationSubject {
  ROUTINE = 'routine',
  WORKSPACE = 'workspace',
  SKILL = 'skill',
  TEAM = 'team',
  INTEGRATION = 'integration',
  KNOWLEDGE_BASE = 'knowledge_base',
}
