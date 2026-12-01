import { Injectable } from '@nestjs/common';
import {
  PromptSlot,
  type CapabilityContribution,
  type RunCapability,
} from 'src/domain/runs/application/run-capabilities/run-capability';

// ponytail: prompt only until AYC-2209 adds word__read_document.
const WORD_INSTRUCTIONS = `<word_context>
The user is chatting with you in the Ayunis pane inside Microsoft Word, next to an open document. You cannot read or change that document. When the user refers to its content, ask them to paste the relevant text into the chat; never guess what the document contains.
</word_context>`;

@Injectable()
export class WordAddInCapability implements RunCapability {
  contribute(): Promise<CapabilityContribution> {
    return Promise.resolve({
      sections: [{ slot: PromptSlot.POLICIES, content: WORD_INSTRUCTIONS }],
    });
  }
}
