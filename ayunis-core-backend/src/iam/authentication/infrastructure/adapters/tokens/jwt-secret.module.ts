import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JWT_SECRET } from './jwt-secret.token';

/**
 * Provides and exports the JWT secret value, read from `auth.jwt.secret`
 * exactly once. Kept as its own module so `JwtModule.registerAsync` can inject
 * the value via its own `imports` — a dynamic module cannot see providers
 * declared on the module that imports it.
 */
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: JWT_SECRET,
      useFactory: (configService: ConfigService) =>
        configService.getOrThrow<string>('auth.jwt.secret'),
      inject: [ConfigService],
    },
  ],
  exports: [JWT_SECRET],
})
export class JwtSecretModule {}
