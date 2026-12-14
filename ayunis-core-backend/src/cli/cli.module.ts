import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule, getDataSourceToken } from '@nestjs/typeorm';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ClsModule } from 'nestjs-cls';
import {
  ClsPluginTransactional,
  TransactionHost,
} from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { UsersRepository } from 'src/iam/users/application/ports/users.repository.port';
import { LocalUsersRepository } from 'src/iam/users/infrastructure/persistence/local/local-users.repository';
import { InvitesRepository } from 'src/iam/invites/application/ports/invites.repository.port';
import { LocalInvitesRepository } from 'src/iam/invites/infrastructure/persistence/local/local-invites.repository';
import { InviteMapper } from 'src/iam/invites/infrastructure/persistence/local/mappers/invite.mapper';
import { ContextModule } from 'src/common/context/context.module';
import { DeleteUserCommand } from 'src/cli/application/commands/users/delete-user.command';
import { GetUserCommand } from 'src/cli/application/commands/users/get-user.command';
import { MakeSuperAdminCommand } from 'src/cli/application/commands/users/make-super-admin.command';
import { RemoveSuperAdminCommand } from 'src/cli/application/commands/users/remove-super-admin.command';
import { rootConfigs } from 'src/config/root-configs';
import { validateEnv } from 'src/config/env.validation';
import dataSource from 'src/db/datasource';
import { LoggingModule } from 'src/common/logger/logging.module';

/**
 * CLI Module for administrative commands
 *
 * NOTE: Seed commands have been moved to lightweight TypeScript scripts
 * in src/db/scripts/ to reduce memory usage. Use `npm run seed:minimal`
 * instead of CLI commands for seeding.
 */
@Module({
  imports: [
    // Load the shared root config list, not a hand-picked subset, so the
    // CLI validates and reads the environment exactly like the API.
    ConfigModule.forRoot({
      isGlobal: true,
      load: rootConfigs,
      validate: validateEnv,
    }),
    LoggingModule,
    ClsModule.forRoot({
      global: true,
      plugins: [
        new ClsPluginTransactional({
          imports: [TypeOrmModule],
          adapter: new TransactionalAdapterTypeOrm({
            dataSourceToken: getDataSourceToken(),
          }),
        }),
      ],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) =>
        configService.get('typeorm')!,
      dataSourceFactory: async () => {
        await dataSource.initialize();
        return dataSource;
      },
    }),
    EventEmitterModule.forRoot(),
    ContextModule,
  ],
  providers: [
    // The commands work on the users and invites tables directly; the users
    // and invites modules export only use cases, so the CLI binds the
    // repositories itself.
    {
      provide: UsersRepository,
      useFactory: (txHost: TransactionHost<TransactionalAdapterTypeOrm>) =>
        new LocalUsersRepository(txHost),
      inject: [TransactionHost],
    },
    { provide: InvitesRepository, useClass: LocalInvitesRepository },
    InviteMapper,
    DeleteUserCommand,
    GetUserCommand,
    MakeSuperAdminCommand,
    RemoveSuperAdminCommand,
  ],
})
export class CliModule {}
