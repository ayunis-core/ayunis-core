import { randomUUID } from 'crypto';
import type { FindArtifactWithVersionsUseCase } from 'src/domain/artifacts/application/use-cases/find-artifact-with-versions/find-artifact-with-versions.use-case';
import {
  DocumentArtifact,
  JsxArtifact,
} from 'src/domain/artifacts/domain/artifact.entity';
import { ArtifactVersion } from 'src/domain/artifacts/domain/artifact-version.entity';
import { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { ReadJsxTool } from 'src/domain/tools/domain/tools/read-jsx-tool.entity';
import { ReadJsxToolHandler } from './read-jsx-tool.handler';

describe('ReadJsxToolHandler', () => {
  const threadId = randomUUID();
  const userId = randomUUID();
  const findArtifact = { execute: jest.fn() };
  const handler = new ReadJsxToolHandler(
    findArtifact as unknown as FindArtifactWithVersionsUseCase,
    {
      sourceGetText: { maxLines: 500, maxChars: 20000 },
      websiteContent: { maxLines: 2000, maxChars: 60000 },
    },
  );
  const context = { orgId: randomUUID(), threadId };

  function withCurrentVersion<T extends JsxArtifact | DocumentArtifact>(
    artifact: T,
    content: string,
    datasetNames: string[] = [],
  ): T {
    artifact.versions.push(
      new ArtifactVersion({
        artifactId: artifact.id,
        versionNumber: artifact.currentVersionNumber,
        content,
        authorType: AuthorType.ASSISTANT,
        authorId: null,
        datasetNames,
      }),
    );
    return artifact;
  }

  it('returns the current code, version and dataset names of a JSX artifact', async () => {
    const dashboard = withCurrentVersion(
      new JsxArtifact({
        threadId,
        userId,
        title: 'Wartezeiten',
        currentVersionNumber: 4,
        versions: [],
      }),
      'function App() {\n  return <h1>Wartezeiten</h1>;\n}',
      ['wartezeiten', 'standorte'],
    );
    findArtifact.execute.mockResolvedValue(dashboard);

    const result = JSON.parse(
      await handler.execute({
        tool: new ReadJsxTool(),
        input: { artifact_id: dashboard.id },
        context,
      }),
    ) as { version: number; content: string; datasets: string[] };

    expect(result.version).toBe(4);
    expect(result.datasets).toEqual(['wartezeiten', 'standorte']);
    expect(result.content).toContain('return <h1>Wartezeiten</h1>;');
  });

  it('refuses to read an artifact of another type, so a document is never treated as JSX code', async () => {
    const letter = withCurrentVersion(
      new DocumentArtifact({
        threadId,
        userId,
        title: 'Bescheid',
        versions: [],
      }),
      '<p>Sehr geehrte Damen und Herren</p>',
    );
    findArtifact.execute.mockResolvedValue(letter);

    const call = handler.execute({
      tool: new ReadJsxTool(),
      input: { artifact_id: letter.id },
      context,
    });

    await expect(call).rejects.toThrow(ToolExecutionFailedError);
    await expect(call).rejects.toMatchObject({ exposeToLLM: true });
  });
});
