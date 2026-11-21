import { CreateRoutineTool } from 'src/domain/tools/domain/tools/create-routine-tool.entity';
import { InternetSearchTool } from 'src/domain/tools/domain/tools/internet-search-tool.entity';
import { RuntimeToolIntegrationRegistry } from './runtime-tool-integration.registry';

describe('RuntimeToolIntegrationRegistry', () => {
  it('reports a card tool added by a refresh as awaiting its client result through the set it handed out', () => {
    const registry = new RuntimeToolIntegrationRegistry([
      new InternetSearchTool(),
    ]);
    const awaiting = registry.awaitingClientResultToolNames;

    expect(awaiting.has('create_routine')).toBe(false);

    registry.replaceTools([new InternetSearchTool(), new CreateRoutineTool()]);

    expect(awaiting.has('create_routine')).toBe(true);
    expect(awaiting.has('internet_search')).toBe(false);
  });
});
