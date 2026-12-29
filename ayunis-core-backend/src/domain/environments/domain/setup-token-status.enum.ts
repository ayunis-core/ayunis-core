/** `none`: no token is waiting to be used, either never issued or already exchanged. */
export enum SetupTokenStatus {
  NONE = 'none',
  ACTIVE = 'active',
  EXPIRED = 'expired',
}
