import ingestionConfig from './ingestion.config';
import { modelsConfig } from './models.config';
import { authenticationConfig } from './authentication.config';
import { typeormConfig } from './typeorm.config';
import { embeddingsConfig } from './embeddings.config';
import storageConfig from './storage.config';
import { webConfig } from './web.config';
import { appConfig } from './app.config';
import { legalConfig } from './legal.config';
import { subscriptionsConfig } from './subscriptions.config';
import { emailsConfig } from './emails.config';
import internetSearchConfig from './internet-search.config';
import { mcpConfig } from './mcp.config';
import { marketplaceConfig } from './marketplace.config';
import toolsConfig from './tools.config';
import { featuresConfig, settableFeaturesConfig } from './features.config';
import { frontendConfig } from './frontend.config';
import { metricsConfig } from './metrics.config';
import { redisConfig } from './redis.config';
import { gotenbergConfig } from './gotenberg.config';
import { retentionConfig } from './retention.config';
import { urlConfig } from './url.config';
import { ssoOidcConfig } from 'src/config/sso-oidc.config';
import { coreConnectConfig } from './core-connect.config';
import { routinesConfig } from './routines.config';
import { recordingsConfig } from './recordings.config';
import { releaseNotesConfig } from './release-notes.config';
import { adventCalendarConfig } from './advent-calendar.config';
import { connectorsConfig } from './connectors.config';

/**
 * Config factories for every Nest entrypoint's ConfigModule.forRoot.
 *
 * Which namespaces a bootstrap needs is determined by its transitive module
 * graph, which an entrypoint author cannot see — e.g. the admin CLI pulls in
 * UsersModule/InvitesModule, whose JwtModule factories getOrThrow
 * 'auth.jwt.secret'. Every entrypoint (AppModule, CliModule, future workers)
 * must load this same list instead of hand-picking namespaces, so a config
 * read cannot fail in one bootstrap context while working in another.
 */
export const rootConfigs = [
  ingestionConfig,
  modelsConfig,
  authenticationConfig,
  typeormConfig,
  embeddingsConfig,
  storageConfig,
  webConfig,
  appConfig,
  legalConfig,
  subscriptionsConfig,
  emailsConfig,
  internetSearchConfig,
  mcpConfig,
  marketplaceConfig,
  toolsConfig,
  featuresConfig,
  settableFeaturesConfig,
  frontendConfig,
  metricsConfig,
  redisConfig,
  gotenbergConfig,
  retentionConfig,
  urlConfig,
  ssoOidcConfig,
  coreConnectConfig,
  routinesConfig,
  recordingsConfig,
  releaseNotesConfig,
  connectorsConfig,
  adventCalendarConfig,
];
