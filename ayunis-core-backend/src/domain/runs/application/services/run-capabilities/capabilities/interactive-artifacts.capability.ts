import { Injectable } from '@nestjs/common';
import { JSX_ARTIFACT_REFERENCE } from '@ayunis/artifact-sandbox/reference';
import { ArtifactToolAssemblerService } from 'src/domain/runs/application/services/artifact-tool-assembler.service';
import { JsxArtifact } from 'src/domain/artifacts/domain/artifact.entity';
import type { RunCapabilityContext } from 'src/domain/runs/application/models/run-capabilities/run-capability-context.model';
import {
  PromptSlot,
  type CapabilityContribution,
  type RunCapability,
} from 'src/domain/runs/application/models/run-capabilities/run-capability.model';

const INTERACTIVE_ARTIFACT_USAGE = `<interactive_artifact_usage>
Use create_jsx when the user asks for something interactive or richer than a document, table or static diagram: a dashboard, an interactive diagram or visualisation, a widget, a landing page or a clickable mockup. For a single chart, prefer bar_chart, line_chart or pie_chart; for a static flowchart, prefer create_diagram. When you talk to the user about these artifacts, call them an interactive view (in German "interaktive Ansicht"), not a preview, a JSX artifact or a React component.

To change an existing JSX artifact, prefer edit_jsx: it replaces only the passages you name and keeps the rest of the code intact. Use update_jsx only to rewrite most of the component. Take expected_version from your latest create_jsx, update_jsx, edit_jsx or read_jsx result, or from the list of available JSX artifacts in the tool descriptions. If you do not have the artifact's current code in the conversation, for example because earlier messages were summarized, call read_jsx first and copy old_text from its result.

After every create_jsx, update_jsx or edit_jsx, call check_artifact with the artifact ID and the version from that result before you reply to the user. It renders that version in the user's browser and reports runtime errors, failed imports and datasets that are unavailable or not bound. If its result has a screenshot, look at it too: empty or cut-off charts, overlapping text, unreadable colours and content that doesn't fit are problems as well. Fix what it reports with edit_jsx and check the new version. After three fixes that don't solve a problem, stop and tell the user what is still wrong. Only tell the user the artifact is ready once a check found no problems.

Never paste the rows of an uploaded file or a spreadsheet into the code. Call inspect_data to see the columns, types and a few sample rows of a data source or spreadsheet artifact, then bind the data with the datasets parameter and read it in the component with useData(name): data_source_id copies an upload into the artifact, so the dashboard keeps working after the chat is deleted; spreadsheet_artifact_id links a spreadsheet live, so the dashboard shows its current values; columns and rows are only for small tables you write yourself. To prepare data first (filter, aggregate, join), write a CSV with code_execution and bind the resulting data source.
</interactive_artifact_usage>`;

@Injectable()
export class InteractiveArtifactsCapability implements RunCapability {
  readonly id = 'interactive_artifacts';
  readonly description =
    'Create, edit and read interactive React artifacts — dashboards, interactive diagrams and visualisations, widgets, landing pages and clickable mockups — that the user opens as an interactive view next to the chat, and bind uploaded data or spreadsheets to them. Load it right away, without asking first, whenever the user asks for a dashboard, something interactive or an interactive view (Dashboard, interaktiv, interaktive Ansicht, interaktive Grafik, Klick-Prototyp, Vorschau). Not for letters, reports, tables to edit or static diagrams.';

  constructor(
    private readonly artifactToolAssembler: ArtifactToolAssemblerService,
  ) {}

  /** A thread with a JSX artifact keeps the tools that change it. */
  isRequiredBy(context: RunCapabilityContext): Promise<boolean> {
    return this.artifactToolAssembler.threadHasArtifacts(
      context.thread,
      (artifact) => artifact instanceof JsxArtifact,
    );
  }

  async contribute(
    context: RunCapabilityContext,
  ): Promise<CapabilityContribution> {
    if (!context.model.canUseTools) return {};
    const tools = await this.artifactToolAssembler.assembleJsxTools(
      context.thread,
    );
    return {
      tools,
      sections: [
        { slot: PromptSlot.TOOL_USAGE, content: INTERACTIVE_ARTIFACT_USAGE },
        { slot: PromptSlot.TOOL_USAGE, content: JSX_ARTIFACT_REFERENCE },
      ],
    };
  }
}
