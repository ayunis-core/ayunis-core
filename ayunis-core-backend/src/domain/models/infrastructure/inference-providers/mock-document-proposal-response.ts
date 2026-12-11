import type { ProviderChunk, ProviderRequest } from '@ayunis/inference';
import { mockTextResponse, mockToolCallResponse } from './mock-chunk-responses';

const PROPOSAL_HTML = [
  '<h1>Planning report</h1>',
  '<p><strong>Draft</strong> for <em>review</em>. <a href="https://example.com/plan">Planning reference</a></p>',
  '<ol><li>Prepare the report<ul><li>Review supporting figures</li></ul></li></ol>',
  '<table><thead><tr><th>Activity</th><th>Owner</th><th>Milestone</th></tr></thead>',
  '<tbody><tr><td>Review the departmental operating budget</td><td>Finance</td><td>Draft approval</td></tr></tbody></table>',
].join('');

const CREATE_PROMPT = 'Draft a proposal for the planning report.';
const REVISE_PROMPT = 'Revise the planning report proposal.';
const CREATE_CALL_PREFIX = 'mock-document-proposal-create-';
const REVISE_CALL_PREFIX = 'mock-document-proposal-update-';

export function mockDocumentProposalResponse(
  request: ProviderRequest,
  userText: string,
): AsyncIterable<ProviderChunk> | null {
  if (userText !== CREATE_PROMPT && userText !== REVISE_PROMPT) return null;
  const isRevision = userText === REVISE_PROMPT;
  const toolName = isRevision ? 'update_document' : 'create_document';
  if (!request.tools.some((tool) => tool.name === toolName)) return null;

  const prefix = isRevision ? REVISE_CALL_PREFIX : CREATE_CALL_PREFIX;
  const lastUser = request.messages.findLastIndex(
    ({ role }) => role === 'user',
  );
  const settled = toolResults(request.messages.slice(lastUser + 1)).some(
    ({ toolCallId }) => toolCallId.startsWith(prefix),
  );
  if (settled) return mockTextResponse('The planning report draft is ready.');

  return isRevision
    ? mockRevisedProposal(request)
    : mockToolCallResponse(prefix, toolName, {
        title: 'Planning report proposal',
        content: PROPOSAL_HTML,
      });
}

function mockRevisedProposal(request: ProviderRequest) {
  if (!request.tools.some(({ name }) => name === 'word__read_document'))
    return null;
  const created = toolResults(request.messages).findLast(({ toolCallId }) =>
    toolCallId.startsWith(CREATE_CALL_PREFIX),
  );
  if (!created) return null;
  const { artifactId, version } = JSON.parse(created.result) as {
    artifactId: string;
    version: number;
  };
  return mockToolCallResponse(REVISE_CALL_PREFIX, 'update_document', {
    artifact_id: artifactId,
    expected_version: version,
    content: PROPOSAL_HTML.replace(
      'Planning report</h1>',
      'Revised planning report</h1>',
    ),
  });
}

function toolResults(messages: ProviderRequest['messages']) {
  return messages
    .flatMap(({ content }) => content)
    .filter((part) => part.type === 'tool_result');
}
