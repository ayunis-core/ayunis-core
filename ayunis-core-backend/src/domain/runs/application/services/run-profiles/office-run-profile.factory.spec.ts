import type { RunCapability } from 'src/domain/runs/application/models/run-capabilities/run-capability.model';
import { OfficeRunProfileFactory } from './office-run-profile.factory';
import { eager } from 'src/domain/runs/application/models/run-profiles/run-profile.model';

const capability = (name: string) => ({ name }) as unknown as RunCapability;

const common = {
  dateTime: capability('dateTime'),
  dataHandling: capability('dataHandling'),
  anonymization: capability('anonymization'),
  behavior: capability('behavior'),
  plainFormatting: capability('plainFormatting'),
  replyLanguage: capability('replyLanguage'),
  legalReferences: capability('legalReferences'),
  customInstructions: capability('customInstructions'),
  internet: capability('internet'),
  threadSources: capability('threadSources'),
  knowledgeBases: capability('knowledgeBases'),
  recordings: capability('recordings'),
  oparl: capability('oparl'),
  notificationContext: capability('notificationContext'),
  releaseNoteContext: capability('releaseNoteContext'),
  workspaceInstructions: capability('workspaceInstructions'),
  chatHistory: capability('chatHistory'),
  mcp: capability('mcp'),
};

function buildFactory(): OfficeRunProfileFactory {
  return new OfficeRunProfileFactory(common);
}

describe('OfficeRunProfileFactory', () => {
  it('builds Outlook from the registry-defined capability order', () => {
    const outlookAddIn = capability('outlookAddIn');

    const profile = buildFactory().create('outlook', { outlookAddIn });

    expect(profile.id).toBe('outlook');
    expect(profile.capabilities).toEqual(
      eager(
        common.dateTime,
        common.dataHandling,
        common.anonymization,
        common.behavior,
        common.plainFormatting,
        common.replyLanguage,
        common.legalReferences,
        outlookAddIn,
        common.customInstructions,
        common.internet,
        common.threadSources,
        common.knowledgeBases,
        common.recordings,
        common.oparl,
        common.notificationContext,
        common.releaseNoteContext,
        common.workspaceInstructions,
        common.chatHistory,
        common.mcp,
      ),
    );
  });

  it('builds Excel from the registry-defined capability order', () => {
    const excelAddIn = capability('excelAddIn');
    const profile = buildFactory().create('excel', { excelAddIn });

    expect(profile.id).toBe('excel');
    expect(profile.capabilities).toEqual(
      eager(
        common.dateTime,
        common.dataHandling,
        common.anonymization,
        common.behavior,
        common.plainFormatting,
        common.replyLanguage,
        common.legalReferences,
        excelAddIn,
        common.customInstructions,
        common.internet,
        common.threadSources,
        common.knowledgeBases,
        common.recordings,
        common.oparl,
        common.notificationContext,
        common.releaseNoteContext,
        common.workspaceInstructions,
        common.chatHistory,
        common.mcp,
      ),
    );
  });
});
