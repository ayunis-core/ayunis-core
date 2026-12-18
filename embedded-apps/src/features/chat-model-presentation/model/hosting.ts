export const HostedIn = {
  DE: 'DE',
  EU: 'EU',
  US: 'US',
  SELF_HOSTED: 'SELF_HOSTED',
  AYUNIS: 'AYUNIS',
} as const;
export type HostedIn = (typeof HostedIn)[keyof typeof HostedIn];
