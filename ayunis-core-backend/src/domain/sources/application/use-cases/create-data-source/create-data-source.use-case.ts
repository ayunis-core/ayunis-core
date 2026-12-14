import {
  CSVDataSource,
  DataSource,
} from 'src/domain/sources/domain/sources/data-source.entity';
import { SourceRepository } from 'src/domain/sources/application/ports/source.repository.port';
import {
  CreateDataSourceCommand,
  CreateCSVDataSourceCommand,
} from './create-data-source.command';
import { Injectable, Logger } from '@nestjs/common';
import {
  InvalidSourceTypeError,
  UnexpectedSourceError,
} from 'src/domain/sources/application/sources.errors';
import { ApplicationError } from 'src/common/errors/base.error';

@Injectable()
export class CreateDataSourceUseCase {
  private readonly logger = new Logger(CreateDataSourceUseCase.name);

  constructor(private readonly sourceRepository: SourceRepository) {}

  async execute(command: CreateCSVDataSourceCommand): Promise<CSVDataSource>;
  async execute(command: CreateDataSourceCommand): Promise<DataSource>;
  async execute(command: CreateDataSourceCommand): Promise<DataSource> {
    this.logger.log(
      {
        name:
          command instanceof CreateCSVDataSourceCommand
            ? command.name
            : undefined,
        rowCount:
          command instanceof CreateCSVDataSourceCommand
            ? command.data.rows.length
            : undefined,
      },
      'execute',
    );
    try {
      if (command instanceof CreateCSVDataSourceCommand) {
        const dataSource = new CSVDataSource({
          name: command.name,
          data: command.data,
          createdBy: command.createdBy,
        });
        await this.sourceRepository.save(dataSource);
        return dataSource;
      }
      throw new InvalidSourceTypeError(command.constructor.name);
    } catch (error) {
      if (error instanceof ApplicationError) throw error;
      this.logger.error(
        {
          err: error as Error,
        },
        'Error creating data source',
      );
      throw new UnexpectedSourceError('Error creating data source', {
        error: error as Error,
      });
    }
  }
}
