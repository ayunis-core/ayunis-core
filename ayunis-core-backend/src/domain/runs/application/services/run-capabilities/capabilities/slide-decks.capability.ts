import { Injectable } from '@nestjs/common';
import { DECK_REFERENCE } from '@ayunis/artifact-sandbox/reference';
import { FeatureFlag } from 'src/config/feature-flag';
import { ArtifactToolAssemblerService } from 'src/domain/runs/application/services/artifact-tool-assembler.service';
import { DeckArtifact } from 'src/domain/artifacts/domain/artifact.entity';
import { ResolveFeatureFlagsQuery } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.query';
import { ResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';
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

After every create_deck and edit_deck, call check_artifact with the deck ID and the version from that result before you reply to the user. It renders the slides that version changed (every slide of a new deck) in the user's browser on the 1280 × 720 px stage and reports per slide runtime errors, content that runs past the slide, text that doesn't fit its box, datasets and images that are unavailable or not bound, and what becomes an image in PowerPoint. If its result has screenshots, look at them too: text that is too small or crowded, overlapping elements, empty charts and unreadable colours are problems as well. Fix what it reports with edit_deck and check the new version. After three fixes that don't solve a problem, stop and tell the user what is still wrong. Only tell the user the presentation is ready once a check found no problems.

Users can download the presentation as a PowerPoint file and keep editing it there. Headings, paragraphs, lists, tables, Shape with its text, SlideImage and SlideChart stay editable objects in PowerPoint: text and table cells can be changed, and a SlideChart becomes a PowerPoint chart with its data. Everything else becomes an image in its place: icons, charts drawn with recharts, other SVG drawings, React Flow diagrams, gradients, shadows, rotation and other effects. check_artifact lists per slide what becomes an image. Icons and decoration are fine as images; build what the user will want to edit, above all text, numbers and charts, from the editable blocks. Use SlideChart for every chart. Never paste the rows of an uploaded file or a spreadsheet into a slide: call inspect_data to see its columns, bind it with the datasets parameter and read it with useData(name) from @ayunis/slides.

To show a picture, bind it with the images parameter of create_deck or edit_deck and show it with SlideImage or ImageTextSlide by its name. Only images from this conversation can be bound: an image the user uploaded, by the ref from its '[image ref: …]' label, or an image generate_image created, by the image ID it returned. Images from the web are not possible; ask the user to upload the picture instead. For an icon, use lucide-react.
</deck_usage>`;

@Injectable()
export class SlideDecksCapability implements RunCapability {
  readonly id = 'slide_decks';
  readonly description =
    'Create, change and read presentations (slide decks) that the user flips through next to the chat: title, text, bullet list, table, chart and shape slides in the Ayunis design, with charts from uploaded data or spreadsheets. Load it right away, without asking first, whenever the user asks for a presentation, slides or a talk (Präsentation, Folien, Foliensatz, Vortrag, PowerPoint). Not for letters, reports, dashboards or interactive views.';

  constructor(
    private readonly artifactToolAssembler: ArtifactToolAssemblerService,
    private readonly resolveFeatureFlagsUseCase: ResolveFeatureFlagsUseCase,
  ) {}

  /** A thread with a deck keeps the tools that change it. */
  isRequiredBy(context: RunCapabilityContext): Promise<boolean> {
    return this.artifactToolAssembler.threadHasArtifacts(
      context.thread,
      (artifact) => artifact instanceof DeckArtifact,
    );
  }

  /**
   * `inspect_data` and `check_artifact` are shared with the interactive
   * views; a run that already offers them gets them only once. With the
   * org's flag off nothing is offered, not even for a deck the thread has.
   */
  async contribute(
    context: RunCapabilityContext,
    state: CapabilityAssemblyState,
  ): Promise<CapabilityContribution> {
    if (!context.model.canUseTools) return {};
    const flags = await this.resolveFeatureFlagsUseCase.execute(
      new ResolveFeatureFlagsQuery(context.orgId),
    );
    if (!flags[FeatureFlag.SlideDecks].enabled) return {};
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
