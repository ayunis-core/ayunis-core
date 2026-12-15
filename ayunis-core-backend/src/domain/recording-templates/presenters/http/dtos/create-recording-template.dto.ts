import { IntersectionType } from '@nestjs/swagger';
import { RecordingTemplateContentDto } from './recording-template-content.dto';
import { RecordingTemplateOwnerDto } from './recording-template-owner.dto';

class ConcreteRecordingTemplateOwnerDto extends RecordingTemplateOwnerDto {}

export class CreateRecordingTemplateDto extends IntersectionType(
  RecordingTemplateContentDto,
  ConcreteRecordingTemplateOwnerDto,
) {}
