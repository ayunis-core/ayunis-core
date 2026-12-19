/** Pages the app may embed: the academy and release-note video players. */
export const FRAME_SOURCES = [
  "'self'",
  'https://www.loom.com',
  // Academy modules accept loom.com links, which redirect to www.loom.com.
  'https://loom.com',
  'https://player.vimeo.com',
  'https://supercut.ai',
] as const;
