import type {
  AssistantMessageResponseDto,
  EmbeddingModelResponseDto,
  ImageGenerationModelResponseDto,
  LanguageModelResponseDto,
  OcrModelResponseDto,
  RoutineFavoriteResponseDto,
  SystemMessageResponseDto,
  ThreadFavoriteResponseDto,
  ToolResultMessageResponseDto,
  UserMessageResponseDto,
  WorkspaceFavoriteResponseDto,
} from './generated/ayunisCoreAPI.schemas';

// Compatibility aliases for anonymous response types no longer emitted by Orval 8.
export type FavoritesControllerFindAll200Item =
  | WorkspaceFavoriteResponseDto
  | ThreadFavoriteResponseDto
  | RoutineFavoriteResponseDto;
export type RunMessageResponseDtoMessage =
  | UserMessageResponseDto
  | AssistantMessageResponseDto
  | ToolResultMessageResponseDto
  | SystemMessageResponseDto;
export type SuperAdminCatalogModelsControllerGetAllCatalogModels200Item =
  | LanguageModelResponseDto
  | EmbeddingModelResponseDto
  | ImageGenerationModelResponseDto
  | OcrModelResponseDto;

// Re-export all generated API functions and types
export * from './generated/ayunisCoreAPI';
export * from './generated/ayunisCoreAPI.schemas';

export { customAxiosInstance } from './request';
