import { randomUUID } from 'crypto';
import type { ContextService } from 'src/common/context/services/context.service';
import { DeckImageBindingsService } from './deck-image-bindings.service';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import type { DownloadReferenceImagesUseCase } from 'src/domain/threads/application/use-cases/download-reference-images/download-reference-images.use-case';
import type { DownloadReferenceImagesQuery } from 'src/domain/threads/application/use-cases/download-reference-images/download-reference-images.query';
import { MessageImageNotFoundError } from 'src/domain/threads/application/threads.errors';

const threadId = randomUUID();
const messageId = randomUUID();
const generatedId = randomUUID();

function setup() {
  const download = { execute: jest.fn() };
  const service = new DeckImageBindingsService(
    download as unknown as DownloadReferenceImagesUseCase,
    {
      get: jest.fn().mockReturnValue(randomUUID()),
    } as unknown as ContextService,
  );
  const resolve = (images: { name: string; image_ref: string }[]) =>
    service.resolve({ toolName: 'create_deck', threadId, images });
  return { download, resolve };
}

describe('DeckImageBindingsService', () => {
  it('binds every image under its own name, whatever order the thread returns them in', async () => {
    const { download, resolve } = setup();
    download.execute.mockResolvedValue([
      {
        ref: generatedId,
        data: Buffer.from('plakat'),
        contentType: 'image/png',
      },
      {
        ref: `${messageId}:0`,
        data: Buffer.from('foto'),
        contentType: 'image/jpeg',
      },
    ]);

    const bindings = await resolve([
      { name: 'rathaus', image_ref: `${messageId}:0` },
      { name: 'plakat', image_ref: generatedId },
    ]);

    expect(bindings).toEqual([
      { name: 'rathaus', data: Buffer.from('foto'), contentType: 'image/jpeg' },
      { name: 'plakat', data: Buffer.from('plakat'), contentType: 'image/png' },
    ]);
    const query = download.execute.mock
      .calls[0][0] as DownloadReferenceImagesQuery;
    expect(query.uploadedImageRefs).toEqual([{ messageId, index: 0 }]);
    expect(query.generatedImageIds).toEqual([generatedId]);
  });

  it('names the image the thread skipped as too large instead of binding another one in its place', async () => {
    const { download, resolve } = setup();
    download.execute.mockResolvedValue([
      {
        ref: `${messageId}:1`,
        data: Buffer.from('klein'),
        contentType: 'image/png',
      },
    ]);

    const result = resolve([
      { name: 'gross', image_ref: `${messageId}:0` },
      { name: 'klein', image_ref: `${messageId}:1` },
    ]);

    await expect(result).rejects.toThrow(ToolExecutionFailedError);
    await expect(result).rejects.toThrow(/Image "gross".*larger than 10 MB/);
  });

  it('tells the model which refs it can bind when a ref is not an image of this chat', async () => {
    const { download, resolve } = setup();
    download.execute.mockRejectedValue(
      new MessageImageNotFoundError(messageId, 3),
    );

    await expect(
      resolve([{ name: 'rathaus', image_ref: `${messageId}:3` }]),
    ).rejects.toThrow(/Only refs from '\[image ref: …\]' labels/);
  });
});
