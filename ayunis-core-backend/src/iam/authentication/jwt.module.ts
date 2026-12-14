import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { JWT_SECRET } from 'src/iam/authentication/infrastructure/adapters/tokens/jwt-secret.token';
import { JwtSecretModule } from 'src/iam/authentication/infrastructure/adapters/tokens/jwt-secret.module';

/**
 * Single source of truth for the JWT signing/verification secret across the
 * IAM area. `auth.jwt.secret` is read in exactly one place (`JwtSecretModule`)
 * and exposed to `@nestjs/jwt`'s `JwtModule` — used by every token-issuing
 * service (`EmailConfirmationJwtService`, `InviteJwtService`,
 * `LocalAuthenticationRepository`). The passport `JwtStrategy` reads the same
 * value through the `JWT_SECRET` token, which `AuthenticationModule` imports
 * from `JwtSecretModule` itself.
 *
 * No module-level `signOptions.expiresIn` default is configured here: each
 * token-issuing service passes its own `expiresIn` per `sign()` call, so
 * token expiries stay explicit at the call site.
 */
@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [JwtSecretModule],
      inject: [JWT_SECRET],
      useFactory: (secret: string) => ({ secret }),
    }),
  ],
  exports: [JwtModule],
})
export class JwtConfigModule {}
