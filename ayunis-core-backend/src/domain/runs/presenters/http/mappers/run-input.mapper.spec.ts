import { RunInputMapper } from './run-input.mapper';
import {
  RunUserInput,
  RunToolResultInput,
} from 'src/domain/runs/domain/run-input.entity';
import type { SendMessageDto } from 'src/domain/runs/presenters/http/dtos/send-message.dto';
import { randomUUID } from 'crypto';
import { UploadBytes } from 'src/domain/runs/presenters/http/image-upload/upload-bytes';

it('takes upload bytes out of the storage holder without copying them', () => {
  const buffer = Buffer.from('phone photo');
  const bytes = new UploadBytes(buffer);
  const file = {
    bytes,
    mimetype: 'image/jpeg',
  } as unknown as Express.Multer.File;
  const input = RunInputMapper.toCommand(
    { threadId: randomUUID(), imageAltTexts: ['Town hall'] },
    [file],
  );
  expect(input).toBeInstanceOf(RunUserInput);
  expect((input as RunUserInput).pendingImages[0]).toEqual({
    buffer,
    contentType: 'image/jpeg',
    altText: 'Town hall',
  });
  expect((input as RunUserInput).pendingImages[0].buffer).toBe(buffer);
  expect(bytes.isEmpty).toBe(true);
});

it('refuses a file record that did not come through the image storage', () => {
  const file = {
    buffer: Buffer.from('raw'),
    mimetype: 'image/jpeg',
  } as Express.Multer.File;
  expect(() =>
    RunInputMapper.toCommand({ threadId: randomUUID() }, [file]),
  ).toThrow(TypeError);
});

it('gives the images posted with a tool result to that result', () => {
  const buffer = Buffer.from('artifact screenshot');
  const bytes = new UploadBytes(buffer);
  const file = {
    bytes,
    mimetype: 'image/png',
  } as unknown as Express.Multer.File;
  const releaseUploads = jest.fn();
  const dto = {
    threadId: randomUUID(),
    toolResult: { toolId: 'check-1', toolName: 'check', result: 'ok' },
  } as SendMessageDto;

  const input = RunInputMapper.toCommand(
    dto,
    [file],
    undefined,
    releaseUploads,
  ) as RunToolResultInput;

  expect(input).toBeInstanceOf(RunToolResultInput);
  expect(input.pendingImages).toEqual([{ buffer, contentType: 'image/png' }]);
  expect(bytes.isEmpty).toBe(true);
  expect(releaseUploads).not.toHaveBeenCalled();
  input.releaseImages();
  expect(input.pendingImages).toEqual([]);
  expect(releaseUploads).toHaveBeenCalledTimes(1);
});

it('hands the upload release to the run input, which calls it with the images', () => {
  const releaseUploads = jest.fn();
  const file = {
    bytes: new UploadBytes(Buffer.from('phone photo')),
    mimetype: 'image/jpeg',
  } as unknown as Express.Multer.File;
  const input = RunInputMapper.toCommand(
    { threadId: randomUUID() },
    [file],
    undefined,
    releaseUploads,
  ) as RunUserInput;
  expect(releaseUploads).not.toHaveBeenCalled();
  input.releaseImages();
  expect(input.pendingImages).toEqual([]);
  expect(releaseUploads).toHaveBeenCalledTimes(1);
});
