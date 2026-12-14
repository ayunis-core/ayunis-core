import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ModelsModule } from 'src/domain/models/models.module';
import { QuotasModule } from 'src/iam/quotas/quotas.module';
import { AuthorizationModule } from 'src/iam/authorization/authorization.module';
import { ChatCompletionsController } from './presenters/http/chat-completions.controller';
import { ModelsController } from './presenters/http/models.controller';
import { ExecuteOpenAIChatCompletionUseCase } from './application/use-cases/execute-openai-chat-completion/execute-openai-chat-completion.use-case';
import { ListOpenAIModelsUseCase } from './application/use-cases/list-openai-models/list-openai-models.use-case';
import { GetOpenAIModelUseCase } from './application/use-cases/get-openai-model/get-openai-model.use-case';
import { OpenAIModelMapper } from 'src/domain/openai-compat/application/services/openai-model.mapper';
import { OpenAIRequestMapper } from 'src/domain/openai-compat/application/services/openai-request.mapper';
import { OpenAIResponseMapper } from 'src/domain/openai-compat/application/services/openai-response.mapper';
import { OpenAIStreamMapper } from 'src/domain/openai-compat/application/services/openai-stream.mapper';
import { OpenAIErrorMapper } from 'src/domain/openai-compat/application/services/openai-error.mapper';
import { OpenAIExceptionFilter } from './presenters/http/filters/openai-exception.filter';
import { ApplicationErrorFilter } from 'src/common/filters/application-error.filter';
import { FileRetrieverModule } from 'src/domain/retrievers/file-retrievers/file-retriever.module';
import { OpenAIFileContentService } from './application/services/openai-file-content.service';

@Module({
  imports: [
    // Required to consume GetInferenceUseCase, StreamInferenceUseCase,
    // and PermittedModelsRepository.
    ModelsModule,
    // Required to consume the fair-use and paid-call billing use cases.
    QuotasModule,
    // Provides SubscriptionGuard for `@UseGuards(AuthGuard('api-key'),
    // SubscriptionGuard)` so subscription gating runs AFTER api-key auth
    // populates `request.user`.
    AuthorizationModule,
    FileRetrieverModule,
    // ApiKeyStrategy is registered globally by IamModule; AuthGuard('api-key')
    // resolves it from Passport at request time and needs no import here.
    // `@Public()` is read by JwtAuthGuard via Reflector — also no import needed.
  ],
  controllers: [ChatCompletionsController, ModelsController],
  providers: [
    ExecuteOpenAIChatCompletionUseCase,
    ListOpenAIModelsUseCase,
    GetOpenAIModelUseCase,
    OpenAIModelMapper,
    OpenAIFileContentService,
    OpenAIRequestMapper,
    OpenAIResponseMapper,
    OpenAIStreamMapper,
    OpenAIErrorMapper,
    // Injected into OpenAIExceptionFilter so non-openai-compat errors keep
    // the app-wide {code, message} response shape. This global @Catch()
    // filter shadows the ApplicationErrorFilter APP_FILTER registration in
    // AppModule (NestJS picks the last-registered matching global filter),
    // so it must delegate explicitly instead of falling back to NestJS
    // defaults via super.catch.
    ApplicationErrorFilter,
    OpenAIExceptionFilter,
    // ALSO registered as APP_FILTER (in addition to controller-scoped
    // @UseFilters on ChatCompletionsController) so it can intercept errors
    // raised BEFORE the controller dispatches — most importantly Nest's
    // body-parser BadRequestException for malformed JSON, which OpenAI SDK
    // clients expect in the standard envelope. `useExisting` shares the
    // single instance with the controller-scoped binding.
    //
    // Controller-scoped > global APP_FILTER in NestJS resolution, so
    // runtime exceptions (e.g. UnauthorizedException from the api-key
    // guard, which the global ApplicationErrorFilter would otherwise
    // handle with Nest's default body) flow through the @UseFilters
    // binding first.
    {
      provide: APP_FILTER,
      useExisting: OpenAIExceptionFilter,
    },
  ],
})
export class OpenAICompatModule {}
