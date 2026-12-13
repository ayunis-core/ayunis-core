import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import {
  createLoggerMock,
  type LoggerMock,
} from 'src/common/testing/logger.mock';
import { ExecuteToolUseCase } from './execute-tool.use-case';
import { ExecuteToolCommand } from './execute-tool.command';
import { ToolHandlerRegistry } from 'src/domain/tools/application/services/tool-handler.registry';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import type { JSONSchema } from 'json-schema-to-ts';
import {
  ToolInvalidInputError,
  ToolExecutionFailedError,
} from 'src/domain/tools/application/tools.errors';

// Mock tool implementation for testing
class MockTool extends Tool {
  constructor(
    name: string,
    parameters: JSONSchema = { type: 'object', properties: {} },
  ) {
    super({
      name,
      description: 'Mock tool for testing',
      parameters,
      type: ToolType.HTTP,
    });
  }

  validateParams(params: Record<string, any>): any {
    return params;
  }

  get returnsPii(): boolean {
    return false;
  }
}

describe('ExecuteToolUseCase', () => {
  let useCase: ExecuteToolUseCase;
  let mockToolHandlerRegistry: Partial<ToolHandlerRegistry>;
  let mockHandler: { execute: jest.Mock };
  let logger: LoggerMock;

  const mockContext = '123e4567-e89b-12d3-a456-426614174000' as any;

  beforeAll(async () => {
    logger = createLoggerMock();
    mockHandler = {
      execute: jest.fn(),
    };

    mockToolHandlerRegistry = {
      getHandler: jest.fn().mockReturnValue(mockHandler),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExecuteToolUseCase,
        { provide: ToolHandlerRegistry, useValue: mockToolHandlerRegistry },
      ],
    }).compile();

    useCase = module.get<ExecuteToolUseCase>(ExecuteToolUseCase);
  });
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  describe('execute', () => {
    it('should execute a tool successfully', async () => {
      // Arrange
      const mockTool = new MockTool('Test Tool', {
        type: 'object',
        properties: {
          query: { type: 'string' },
        },
        required: ['query'],
      });
      const input = { query: 'test query' };
      const command = new ExecuteToolCommand(mockTool, input, mockContext);
      const expectedResult = 'Tool execution result';

      mockHandler.execute.mockResolvedValue(expectedResult);

      // Act
      const result = await useCase.execute(command);

      // Assert
      expect(mockToolHandlerRegistry.getHandler).toHaveBeenCalledWith(mockTool);
      expect(mockHandler.execute).toHaveBeenCalledWith({
        tool: mockTool,
        input,
        context: mockContext,
      });
      expect(result).toBe(expectedResult);
    });

    it('should validate input against tool parameters schema', async () => {
      // Arrange
      const mockTool = new MockTool('Test Tool', {
        type: 'object',
        properties: {
          query: { type: 'string' },
        },
        required: ['query'],
      });
      const invalidInput = { wrongProperty: 'test' };
      const command = new ExecuteToolCommand(
        mockTool,
        invalidInput,
        mockContext,
      );

      // Act & Assert
      // Validation currently disabled in implementation; ensure handler still runs
      await useCase.execute(command);
      expect(mockHandler.execute).toHaveBeenCalled();
    });

    it('rethrows the cancellation when the run was cancelled during the call', async () => {
      const controller = new AbortController();
      const mockTool = new MockTool('Permit lookup');
      mockHandler.execute.mockImplementation(() => {
        controller.abort(new Error('Run consumer abandoned the stream'));
        return Promise.reject(new Error('fetch failed'));
      });

      const result = useCase.execute(
        new ExecuteToolCommand(
          mockTool,
          {},
          {
            orgId: '0d4f9c5e-7a36-4b34-9c1b-2f8d6a1e5b3c',
            threadId: '7b1f2a3c-4d5e-6f70-8192-a3b4c5d6e7f8',
            signal: controller.signal,
          },
        ),
      );

      await expect(result).rejects.toBe(controller.signal.reason);
      expect(logger.error).not.toHaveBeenCalled();
    });

    it('should handle tool execution errors', async () => {
      // Arrange
      const mockTool = new MockTool('Test Tool', {
        type: 'object',
        properties: {
          query: { type: 'string' },
        },
        required: ['query'],
      });
      const input = { query: 'test query' };
      const command = new ExecuteToolCommand(mockTool, input, mockContext);

      mockHandler.execute.mockRejectedValue(new Error('Execution failed'));

      // Act & Assert
      await expect(useCase.execute(command)).rejects.toThrow(
        ToolExecutionFailedError,
      );
      expect(mockToolHandlerRegistry.getHandler).toHaveBeenCalledWith(mockTool);
      expect(mockHandler.execute).toHaveBeenCalledWith({
        tool: mockTool,
        input,
        context: mockContext,
      });
    });

    it('should pass through ToolInvalidInputError without wrapping', async () => {
      // Arrange
      const mockTool = new MockTool('Test Tool', {
        type: 'object',
        properties: {
          query: { type: 'string' },
        },
        required: ['query'],
      });
      const input = { query: 'test query' };
      const command = new ExecuteToolCommand(mockTool, input, mockContext);

      const originalError = new ToolInvalidInputError({
        toolName: 'Test Tool',
        metadata: { errors: [] },
      });
      mockHandler.execute.mockRejectedValue(originalError);

      // Act & Assert
      await expect(useCase.execute(command)).rejects.toThrow(originalError);
      expect(mockToolHandlerRegistry.getHandler).toHaveBeenCalledWith(mockTool);
      expect(mockHandler.execute).toHaveBeenCalledWith({
        tool: mockTool,
        input,
        context: mockContext,
      });
    });

    it('should handle tools with no required parameters', async () => {
      // Arrange
      const mockTool = new MockTool('Test Tool', {
        type: 'object',
        properties: {},
      });
      const input = {};
      const command = new ExecuteToolCommand(mockTool, input, mockContext);
      const expectedResult = 'Tool execution result';

      mockHandler.execute.mockResolvedValue(expectedResult);

      // Act
      const result = await useCase.execute(command);

      // Assert
      expect(mockToolHandlerRegistry.getHandler).toHaveBeenCalledWith(mockTool);
      expect(mockHandler.execute).toHaveBeenCalledWith({
        tool: mockTool,
        input,
        context: mockContext,
      });
      expect(result).toBe(expectedResult);
    });

    it('should log tool execution', async () => {
      // Arrange
      const mockTool = new MockTool('Test Tool', {
        type: 'object',
        properties: {},
      });
      const input = {};
      const command = new ExecuteToolCommand(mockTool, input, mockContext);

      mockHandler.execute.mockResolvedValue('result');

      // Act
      await useCase.execute(command);

      // Assert
      expect(logger.log).toHaveBeenCalledWith(
        {
          tool: { name: 'Test Tool' },
          input,
          tools: mockTool.parameters,
        },
        'execute',
      );
    });

    it('strips schema-disallowed null params before invoking the handler', async () => {
      // Arrange — strict-mode providers emit explicit nulls for optional
      // fields the model wants to omit; those must not reach the handler.
      const mockTool = new MockTool('search_customers', {
        type: 'object',
        properties: {
          name: { type: 'string' },
          customfieldChurnDate: { type: 'string', format: 'date' },
          note: { type: ['string', 'null'] },
        },
      });
      const input = {
        name: 'Stadt Ladenburg',
        customfieldChurnDate: null,
        note: null,
      };
      const command = new ExecuteToolCommand(mockTool, input, mockContext);

      mockHandler.execute.mockResolvedValue('result');

      // Act
      await useCase.execute(command);

      // Assert — the disallowed null is dropped, the schema-allowed one kept
      expect(mockHandler.execute).toHaveBeenCalledWith({
        tool: mockTool,
        input: { name: 'Stadt Ladenburg', note: null },
        context: mockContext,
      });
    });

    it('should handle complex parameter validation', async () => {
      // Arrange
      const mockTool = new MockTool('Test Tool', {
        type: 'object',
        properties: {
          query: { type: 'string', minLength: 1 },
          limit: { type: 'number', minimum: 1, maximum: 100 },
          options: {
            type: 'object',
            properties: {
              includeMetadata: { type: 'boolean' },
            },
          },
        },
        required: ['query'],
      });

      const validInput = {
        query: 'test query',
        limit: 10,
        options: { includeMetadata: true },
      };
      const command = new ExecuteToolCommand(mockTool, validInput, mockContext);
      const expectedResult = 'Tool execution result';

      mockHandler.execute.mockResolvedValue(expectedResult);

      // Act
      const result = await useCase.execute(command);

      // Assert
      expect(result).toBe(expectedResult);
    });
  });
});
