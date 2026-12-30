import { Injectable } from '@nestjs/common';
import {
  PromptSlot,
  type CapabilityContribution,
  type RunCapability,
} from 'src/domain/runs/application/models/run-capabilities/run-capability.model';

const PLAIN_FORMATTING =
  'Avoid over-formatting. Use lists, headers, and bullet points only when they genuinely improve clarity — not as a default structure. In casual conversation, respond in sentences and paragraphs.';

/** For surfaces whose answers are read in a narrow pane, without visuals. */
@Injectable()
export class PlainFormattingCapability implements RunCapability {
  readonly id = 'plain_formatting';
  readonly description = 'Answer in sentences, with little formatting.';

  contribute(): CapabilityContribution {
    return {
      sections: [{ slot: PromptSlot.FRAMING, content: PLAIN_FORMATTING }],
    };
  }
}
