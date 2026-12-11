# Usage Domain

The Usage domain is responsible for tracking and analyzing user interactions with AI models in the Ayunis Core system. It provides comprehensive usage analytics for administrators to monitor token consumption, costs, and user activity patterns.

## Overview

This domain implements usage collection, aggregation, and reporting functionality that supports both cloud and self-hosted deployments with different cost visibility requirements. The module follows Feature-Sliced Design architecture principles and uses CQRS pattern for operations.

## Key Features

- **Usage Collection**: Automatic tracking of token usage during AI inference
- **Cost Calculation**: Self-hosted deployment cost tracking with configurable pricing
- **Usage Analytics**: Provider, model, and user-level usage statistics
- **Deployment Mode Awareness**: Conditional cost information based on hosting type
- **Time-based Analysis**: Flexible date range queries and time series data
- **Pagination & Search**: Efficient handling of large user datasets
- **Category Usage**: Credits per usage category, total and per day (super admins only)
- **Model Distribution**: Usage statistics grouped by individual models
- **User Activity Tracking**: Automatic detection of active vs inactive users

## Architecture

### Domain Layer

#### Entities

- **Usage**: One credit ledger entry: organization, attribution (user, API key or organization), category, consumption (tokens, audio seconds or pages, with provider model and rate) and charge
- **ProviderUsage**: Aggregated usage statistics grouped by model provider with time series data
- **UsageStats**: Overall usage statistics including totals, active users, and top models
- **ModelDistribution**: Usage distribution by individual models with percentage breakdown
- **UserUsageItem**: Per-user usage statistics
- **TimeSeriesPoint**: Time-based data point for trend analysis

#### Value Objects

- **UsageAggregationType**: Enum for different aggregation strategies (by_provider, by_model, by_user, by_date, by_organization)
- **UsageConstants**: Configuration constants including thresholds, limits, and defaults

### Application Layer

#### Use Cases

- **CollectUsageUseCase**: Collects and persists usage data with cost calculation
- **GetProviderUsageUseCase**: Retrieves provider-level usage statistics with optional time series
- **GetModelDistributionUseCase**: Retrieves model distribution with optional limit
- **GetUserUsageUseCase**: Retrieves paginated user usage with search and sorting
- **GetUsageStatsUseCase**: Retrieves overall usage statistics

#### Ports

- **UsageRepository**: Abstract repository interface defining persistence operations
  - Basic CRUD operations (save, saveBatch)
  - Query methods (findByOrganization, findByUser, findByModel)
  - Analytics queries (getProviderUsage, getModelDistribution, getUserUsage, getUsageStats)
  - Utility methods (getUsageCount)

#### Commands/Queries

- **CollectUsageCommand**: Command for collecting new usage data
- **GetProviderUsageQuery**: Query for provider usage with filters
- **GetModelDistributionQuery**: Query for model distribution
- **GetUserUsageQuery**: Query for user usage with pagination and search
- **GetUsageStatsQuery**: Query for overall statistics

### Infrastructure Layer

- **LocalUsageRepository**: TypeORM-based persistence implementation
- **UsageRecord**: Database entity with optimized indexes
- **UsageMapper**: Domain-to-record conversion utilities
- **UsageQueryMapper**: Query result mapping utilities

### Presentation Layer

- **UsageController**: REST API endpoints for usage analytics
- **DTOs**: Response data transfer objects
  - UsageStatsResponseDto
  - ProviderUsageResponseDto
  - ProviderUsageChartResponseDto
  - ModelDistributionResponseDto
  - UserUsageResponseDto
  - UsageConfigResponseDto
- **Mappers**: Domain-to-DTO conversion utilities

## Usage Collection

Usage data is automatically collected during AI inference through integration with the `ExecuteRunUseCase`:

- **Non-streaming**: Collects usage after inference completion
- **Streaming**: Accumulates usage from streaming chunks
- **Fire-and-forget**: Doesn't block main inference flow
- **Error handling**: Graceful failure without affecting user experience
- **Cost Calculation**: Automatic cost calculation for self-hosted deployments based on model pricing

### Collection Process

1. Usage data is collected after inference completion
2. Cost is calculated based on model pricing (self-hosted only)
3. Usage entity is created and persisted asynchronously
4. Errors are logged but don't affect the main inference flow

## API Endpoints

All endpoints are prefixed with `/usage` and require admin authentication.

### Configuration

- `GET /usage/config` - Get deployment mode and cost display settings

### Analytics

- `GET /usage/stats` - Get overall usage statistics
  - Query params: `startDate`, `endDate` (optional)
- `GET /usage/providers` - Get provider usage breakdown with time series
  - Query params: `startDate`, `endDate`, `includeTimeSeries`, `provider`, `modelName` (optional)
- `GET /usage/providers/chart` - Get chart-ready provider time series aligned by date
  - Query params: `startDate`, `endDate`, `provider`, `modelName` (optional)
- `GET /usage/models` - Get model distribution
  - Query params: `startDate`, `endDate`, `maxModels`, `provider`, `modelName` (optional)
- `GET /usage/users` - Get user usage with pagination and search
  - Query params: `startDate`, `endDate`, `limit`, `offset`, `search`, `sortBy`, `sortOrder` (optional)

### Super admin

- `GET /super-admin/usage/:orgId/categories` - Get credits per category and a daily time series by category for an organization
  - Query params: `startDate`, `endDate` (optional)

## Deployment Modes

### Cloud Mode

- Pure usage tracking without cost information
- Cost fields automatically filtered from responses
- Focus on token consumption and request patterns
- No cost calculation or storage

### Self-hosted Mode

- Full cost tracking and reporting
- Configurable pricing per provider/model
- Cost calculations in EUR (default currency) with 6 decimal precision
- Cost information included in all analytics responses

## Database Schema

The usage table (`UsageRecord`) includes optimized indexes for common query patterns:

- Organization + Date (primary queries)
- User + Date (user-specific analysis)
- Provider + Date (provider comparison)
- Combined Organization + Provider + Date (dashboard queries)

### Schema Fields

- `id`: UUID primary key
- `userId`: UUID reference to user
- `organizationId`: UUID reference to organization
- `provider`: Model provider enum
- `model_name`: Name of the consumed model, stored by value (no reference to the model catalog)
- `inputTokens`: Number of input tokens
- `outputTokens`: Number of output tokens
- `totalTokens`: Total tokens (input + output)
- `cost`: Optional cost in EUR
- `currency`: Optional currency code
- `requestId`: UUID reference to request
- `createdAt`: Timestamp

## Constants and Configuration

- **ACTIVE_USER_DAYS_THRESHOLD**: 30 days (determines active vs inactive users)
- **MAX_MODELS**: 10 (maximum number of models to return, frontend can handle aggregation)
- **DEFAULT_USER_USAGE_LIMIT**: 50 users per page
- **MAX_USER_USAGE_LIMIT**: 1000 users per page
- **MAX_DATE_RANGE_DAYS**: 730 days (2 years, guard against heavy queries)
- **DEFAULT_CURRENCY**: EUR
- **COST_DECIMAL_PLACES**: 6

## Performance Considerations

- **Async Collection**: Usage collection runs asynchronously to avoid blocking inference
- **Optimized Queries**: Strategic indexing for dashboard performance
- **Pagination**: Efficient handling of large user datasets (configurable limits)
- **Aggregation**: Database-level aggregations for better performance
- **Time Series**: Optional time series data to reduce payload when not needed
- **Batch Operations**: Support for batch usage saving
- **Date Range Limits**: Maximum date range to prevent heavy queries

## Error Handling

- **InvalidUsageDataError**: Thrown when usage data validation fails
- **UsageCollectionFailedError**: Thrown when usage collection encounters errors
- Errors are logged but don't affect the main inference flow
- Graceful degradation ensures user experience is not impacted

## Future Enhancements

- Real-time usage streaming
- Advanced cost modeling per model/provider
- Usage alerts and quotas
- Export functionality for usage reports
- Integration with billing systems
- Custom date range presets
- Usage forecasting and trends
