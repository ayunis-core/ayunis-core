/** A place outside the chat that a part links to; the host resolves it. */
export type ChatNavigationTarget = {
  readonly kind: 'recording';
  readonly recordingId: string;
};

/** How the host opens a place outside the chat, and its address. */
export interface ChatNavigation {
  /** Without it, the parts show no link that leaves the chat. */
  readonly onNavigate?: (target: ChatNavigationTarget) => void;
  /** The address of a target, so its link can also open in a new tab. */
  readonly hrefFor?: (target: ChatNavigationTarget) => string;
}
