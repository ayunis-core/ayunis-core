import { Injectable } from '@nestjs/common';
import { DECK_REFERENCE } from '@ayunis/artifact-sandbox/reference';
import { ArtifactToolAssemblerService } from 'src/domain/runs/application/services/artifact-tool-assembler.service';
import { DeckArtifact } from 'src/domain/artifacts/domain/artifact.entity';
import type { RunCapabilityContext } from 'src/domain/runs/application/models/run-capabilities/run-capability-context.model';
import {
  PromptSlot,
  type CapabilityAssemblyState,
  type CapabilityContribution,
  type RunCapability,
} from 'src/domain/runs/application/models/run-capabilities/run-capability.model';

const DECK_USAGE = `<deck_usage>
Use create_deck when the user asks for a presentation or slides, for example for a council meeting, a briefing or a training. For a letter or a report, use create_document; for a dashboard or something interactive, use create_jsx. When you talk to the user about a deck, call it a presentation (in German "Präsentation"), not a deck, slides code or a JSX artifact.

Plan the deck before you write it: a title slide first, one message per slide, a section slide before each larger part, and the slides in the language of the conversation. Write all slides in one create_deck call.

Change a deck with edit_deck, slide by slide: an edit operation for a small change inside one slide, replace to rewrite a slide, and add, delete or move for the order. Put all changes the user asked for into one call; slides you don't name stay exactly as they are. Take expected_version and the slide IDs from your latest create_deck, edit_deck or read_deck result, or from the list of available decks in the tool descriptions. If a slide's current code isn't in the conversation, for example because earlier messages were summarized, call read_deck with its ID first and copy old_text from its result.

Use SlideChart for every chart, so it stays an editable chart when the presentation is opened in PowerPoint. Never paste the rows of an uploaded file or a spreadsheet into a slide: call inspect_data to see its columns, bind it with the datasets parameter and read it with useData(name) from @ayunis/slides.
</deck_usage>`;

@Injectable()
export class SlideDecksCapability implements RunCapability {
  readonly id = 'slide_decks';
  readonly description =
    'Create, change and read presentations (slide decks) that the user flips through next to the chat: title, text, bullet list, table, chart and shape slides in the Ayunis design, with charts from uploaded data or spreadsheets. Load it right away, without asking first, whenever the user asks for a presentation, slides or a talk (Präsentation, Folien, Foliensatz, Vortrag, PowerPoint). Not for letters, reports, dashboards or interactive views.';

  constructor(
    private readonly artifactToolAssembler: ArtifactToolAssemblerService,
  ) {}

  /** A thread with a deck keeps the tools that change it. */
  isRequiredBy(context: RunCapabilityContext): Promise<boolean> {
    return this.artifactToolAssembler.threadHasArtifacts(
      context.thread,
      (artifact) => artifact instanceof DeckArtifact,
    );
  }

  /**
   * `inspect_data` is shared with the interactive views; a run that already
   * offers it gets it only once.
   */
  async contribute(
    context: RunCapabilityContext,
    state: CapabilityAssemblyState,
  ): Promise<CapabilityContribution> {
    if (!context.model.canUseTools) return {};
    const offered = (name: string) =>
      state.reservedToolNames.has(name) && !state.loadableToolNames.has(name);
    const tools = (
      await this.artifactToolAssembler.assembleDeckTools(context.thread)
    ).filter((tool) => !offered(tool.name));
    return {
      tools,
      sections: [
        { slot: PromptSlot.TOOL_USAGE, content: DECK_USAGE },
        { slot: PromptSlot.TOOL_USAGE, content: DECK_REFERENCE },
      ],
    };
  }
}
