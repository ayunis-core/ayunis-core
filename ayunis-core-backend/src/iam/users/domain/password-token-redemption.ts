import type { PasswordSetToken } from './password-set-token.entity';
import type { User } from './user.entity';

export function canRedeemPasswordToken(
  token: PasswordSetToken,
  user: User,
  localPasswordLoginEnabled: boolean,
): boolean {
  return localPasswordLoginEnabled && token.canSetPasswordOf(user);
}
