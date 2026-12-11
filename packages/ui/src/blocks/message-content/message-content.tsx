import './message-content.css';
import { createContext, memo, useContext } from 'react';
import type { ComponentType, ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import type { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { CodeBlockProps as BaseCodeBlockProps } from '@ayunis/ui/blocks/code-block';
type CodeBlockProps = Omit<BaseCodeBlockProps, 'copyLabel'>;
import {
  protectUrlReferences,
  rehypeUrlReferences,
} from './lib/rehype-url-references';
import { rehypeInlineTokens } from './lib/rehype-inline-tokens';
import { resolvePiiTokens } from './lib/pii-token';
import { rehypeLegalMarkers } from './lib/rehype-legal-markers';
import { rehypeSourceCitations } from './lib/rehype-source-citations';
import { protectSourceCitationPipes } from './lib/protect-source-citation-pipes';
import { remarkOpenCodeFences } from './lib/remark-open-code-fences';

// Module constants so react-markdown doesn't re-parse on every render.
const REMARK_PLUGINS = [remarkGfm];
const STREAMING_REMARK_PLUGINS = [remarkGfm, remarkOpenCodeFences];
const REHYPE_PLUGINS = [rehypeInlineTokens];
const LEGAL_REHYPE_PLUGINS = [rehypeInlineTokens, rehypeLegalMarkers];

export interface InlineRenderers {
  PiiToken: ComponentType<{ token: string }>;
  Speaker: ComponentType<{ number: number }>;
  SourceCitation: ComponentType<{
    citation: { chunkId: string; label: string };
  }>;
  UrlReference: ComponentType<{ href?: string; children?: ReactNode }>;
}

export interface MessageContentProps {
  readonly renderers: InlineRenderers;
  readonly masks: ReadonlyMap<string, { value: string }>;
  readonly imagePlaceholder: string;
  readonly codeBlock: ComponentType<CodeBlockProps>;
  children: string;
  className?: string;
  /** Defers highlighting of a trailing code block until its fence closes. */
  isStreaming?: boolean;
  renderLegalReferences?: boolean;
  renderSourceCitations?: boolean;
  renderUrlReferences?: boolean;
  renderImages?: boolean;
  /** Called once a code block's copy reached the clipboard. */
  onCodeCopied?: () => void;
}

interface SpanComponentProps {
  children?: ReactNode;
  // react-markdown delivers hast data attributes in kebab-case.
  'data-pii-token'?: string;
  'data-speaker-token'?: string;
  'data-source-citation'?: string;
  'data-source-chunk-id'?: string;
  'data-source-label'?: string;
}

interface CodeComponentProps {
  inline?: boolean;
  className?: string;
  children?: ReactNode;
  'data-fence-open'?: string;
}

interface ImageComponentProps {
  src?: string;
  alt?: string;
  title?: string;
}

interface TableComponentProps {
  children?: ReactNode;
}

interface AnchorComponentProps {
  href?: string;
  children?: ReactNode;
  'data-legal-reference'?: string;
  'data-url-reference'?: string;
  title?: string;
}

const RenderingContext = createContext<MessageContentProps | undefined>(
  undefined,
);

function usePresentation() {
  const value = useContext(RenderingContext);
  if (!value) throw new Error('Provide message-content presentation');
  return value;
}

function MarkdownSpan(props: Readonly<SpanComponentProps>) {
  const { PiiToken, Speaker, SourceCitation } = usePresentation().renderers;
  const token = props['data-pii-token'];
  if (typeof token === 'string') {
    return <PiiToken token={token} />;
  }
  const speakerNumber = props['data-speaker-token'];
  if (typeof speakerNumber === 'string') {
    return <Speaker number={Number(speakerNumber)} />;
  }
  const isSourceCitation = props['data-source-citation'] === 'true';
  const chunkId = props['data-source-chunk-id'];
  const label = props['data-source-label'];
  if (
    isSourceCitation &&
    typeof chunkId === 'string' &&
    typeof label === 'string'
  ) {
    return <SourceCitation citation={{ chunkId, label }} />;
  }
  return <span>{props.children}</span>;
}

function MarkdownCode({
  inline,
  className,
  children,
  'data-fence-open': fenceOpen,
}: Readonly<CodeComponentProps>) {
  const onCodeCopied = usePresentation().onCodeCopied;
  const CodeBlock = usePresentation().codeBlock;
  const masks = usePresentation().masks;
  // Convert children to string safely
  const childrenStr =
    typeof children === 'string' || typeof children === 'number'
      ? String(children)
      : '';

  if (isInlineCode(inline, className, childrenStr)) {
    return (
      <span className="not-prose">
        <code
          className="bg-muted px-1 py-0.5 rounded text-sm font-mono"
          style={{ display: 'inline' }}
        >
          {childrenStr}
        </code>
      </span>
    );
  }

  // For block code
  const match = /language-(\w+)/.exec(className ?? '');
  const language = match ? match[1] : '';

  return (
    <CodeBlock
      language={language}
      inline={false}
      className={className ?? ''}
      highlight={fenceOpen !== 'true'}
      onCopied={onCodeCopied}
    >
      {/* Code blocks are excluded from read-aloud, so original values never reach the speech provider. */}
      {resolvePiiTokens(childrenStr, masks)}
    </CodeBlock>
  );
}

function isInlineCode(
  inline: boolean | undefined,
  className: string | undefined,
  text: string,
) {
  return (
    inline === true ||
    (inline !== false &&
      !className?.startsWith('language-') &&
      !text.includes('\n'))
  );
}

function MarkdownImage({ src, alt, title }: Readonly<ImageComponentProps>) {
  const { renderImages = true, imagePlaceholder } = usePresentation();
  if (!renderImages) {
    return <span className="text-muted-foreground">{imagePlaceholder}</span>;
  }
  return <img src={src} alt={alt ?? ''} title={title} />;
}

function MarkdownPre({ children }: Readonly<TableComponentProps>) {
  return (
    <div className="my-4" data-speech-text="">
      {children}
    </div>
  );
}

function MarkdownTable({ children }: Readonly<TableComponentProps>) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full table-auto text-left">{children}</table>
    </div>
  );
}

function MarkdownTh({ children }: Readonly<TableComponentProps>) {
  return (
    <th className="px-2 py-2 font-semibold text-foreground text-left">
      {children}
    </th>
  );
}

function MarkdownTd({ children }: Readonly<TableComponentProps>) {
  return <td className="px-2 py-2 text-foreground">{children}</td>;
}

function MarkdownAnchor({
  href,
  children,
  'data-legal-reference': legalReference,
  'data-url-reference': urlReference,
  title,
}: Readonly<AnchorComponentProps>) {
  const { UrlReference } = usePresentation().renderers;
  const isLegalReference = legalReference === 'true';
  if (urlReference === 'true') {
    return <UrlReference href={href}>{children}</UrlReference>;
  }
  return (
    <a
      href={href}
      title={title}
      target="_blank"
      rel="noopener noreferrer"
      className={
        isLegalReference
          ? 'bg-muted text-foreground px-1 py-0.5 rounded font-medium'
          : undefined
      }
      data-testid={isLegalReference ? 'legal-reference' : undefined}
    >
      {children}
    </a>
  );
}

// Module scope so every render hands react-markdown the same component types;
// inline definitions would remount every custom node on each streamed update.
const COMPONENTS: Components = {
  span: MarkdownSpan,
  code: MarkdownCode,
  img: MarkdownImage,
  pre: MarkdownPre,
  table: MarkdownTable,
  th: MarkdownTh,
  td: MarkdownTd,
  a: MarkdownAnchor,
};

function MessageContent(props: Readonly<MessageContentProps>) {
  const {
    children,
    className = '',
    isStreaming = false,
    renderLegalReferences = false,
    renderSourceCitations = false,
    renderUrlReferences = false,
  } = props;
  const { prepared, references } = prepareMarkdown(
    children,
    renderUrlReferences,
    renderSourceCitations,
  );
  return (
    <RenderingContext.Provider value={props}>
      <div
        className={`text leading-relaxed prose prose-sm max-w-none dark:prose-invert ${className}`}
      >
        <ReactMarkdown
          remarkPlugins={
            isStreaming ? STREAMING_REMARK_PLUGINS : REMARK_PLUGINS
          }
          rehypePlugins={resolveRehypePlugins(
            renderLegalReferences,
            renderSourceCitations,
            prepared.separator,
            references,
          )}
          components={COMPONENTS}
        >
          {prepared.markdown}
        </ReactMarkdown>
      </div>
    </RenderingContext.Provider>
  );
}

function prepareMarkdown(
  children: string,
  renderUrlReferences: boolean,
  renderSourceCitations: boolean,
) {
  const urls = protectUrlReferences(renderUrlReferences ? children : '');
  const markdown = renderUrlReferences ? urls.markdown : children;
  const prepared = renderSourceCitations
    ? protectSourceCitationPipes(markdown)
    : { markdown };
  return { prepared, references: urls.references };
}

function resolveRehypePlugins(
  renderLegalReferences: boolean,
  renderSourceCitations: boolean,
  separator?: string,
  references: ReturnType<typeof protectUrlReferences>['references'] = new Map(),
) {
  const base = renderLegalReferences ? LEGAL_REHYPE_PLUGINS : REHYPE_PLUGINS;
  const urlPlugin: [
    typeof rehypeUrlReferences,
    { references: typeof references },
  ] = [rehypeUrlReferences, { references }];
  const plugins = [...base];
  if (renderSourceCitations) {
    const sourcePlugin: [typeof rehypeSourceCitations, { separator?: string }] =
      [rehypeSourceCitations, { separator }];
    return references.size
      ? [...plugins, sourcePlugin, urlPlugin]
      : [...plugins, sourcePlugin];
  }
  return references.size ? [...plugins, urlPlugin] : plugins;
}

export default memo(MessageContent);
