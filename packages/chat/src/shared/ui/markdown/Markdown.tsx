import {
  createContext,
  memo,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { ComponentType, ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import type { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useTranslation } from 'react-i18next';
import DefaultCodeBlock, { type CodeBlockProps } from './Codeblock';
import PiiMaskInline from './PiiMaskInline';
import SpeakerName from './SpeakerName';
import SourceCitationInline from './SourceCitationInline';
import UrlReferenceInline from './UrlReferenceInline';
import {
  protectUrlReferences,
  rehypeUrlReferences,
} from '#/shared/lib/markdown/rehype-url-references.ts';
import { rehypeInlineTokens } from '#/shared/lib/markdown/rehype-inline-tokens.ts';
import { resolvePiiTokens } from '#/shared/lib/markdown/pii-token.ts';
import { usePiiMasks } from './pii-mask-context';
import { rehypeLegalMarkers } from '#/shared/lib/markdown/rehype-legal-markers.ts';
import { rehypeSourceCitations } from '#/shared/lib/markdown/rehype-source-citations.ts';
import { protectSourceCitationPipes } from '#/shared/lib/markdown/protect-source-citation-pipes.ts';
import { remarkOpenCodeFences } from '#/shared/lib/markdown/remark-open-code-fences.ts';
import { rehypeRevealWords } from '#/shared/lib/markdown/rehype-reveal-words.ts';

// Module constants so react-markdown doesn't re-parse on every render.
const REMARK_PLUGINS = [remarkGfm];
const STREAMING_REMARK_PLUGINS = [remarkGfm, remarkOpenCodeFences];
const REHYPE_PLUGINS = [rehypeInlineTokens];
const LEGAL_REHYPE_PLUGINS = [rehypeInlineTokens, rehypeLegalMarkers];

export interface MarkdownProps {
  readonly codeBlock?: ComponentType<CodeBlockProps>;
  children: string;
  className?: string;
  /** Defers highlighting of a trailing code block until its fence closes. */
  isStreaming?: boolean;
  animateText?: boolean;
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
  'data-reveal-word'?: string;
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

const RenderImagesContext = createContext(true);
const CodeBlockContext =
  createContext<ComponentType<CodeBlockProps>>(DefaultCodeBlock);
const CodeCopiedContext = createContext<(() => void) | undefined>(undefined);

function MarkdownSpan(props: Readonly<SpanComponentProps>) {
  const token = props['data-pii-token'];
  if (typeof token === 'string') {
    return <PiiMaskInline token={token} />;
  }
  const speakerNumber = props['data-speaker-token'];
  if (typeof speakerNumber === 'string') {
    return <SpeakerName number={Number(speakerNumber)} />;
  }
  const isSourceCitation = props['data-source-citation'] === 'true';
  const chunkId = props['data-source-chunk-id'];
  const label = props['data-source-label'];
  if (
    isSourceCitation &&
    typeof chunkId === 'string' &&
    typeof label === 'string'
  ) {
    return <SourceCitationInline citation={{ chunkId, label }} />;
  }
  return (
    <span data-reveal-word={props['data-reveal-word']}>{props.children}</span>
  );
}

function MarkdownCode({
  inline,
  className,
  children,
  'data-fence-open': fenceOpen,
}: Readonly<CodeComponentProps>) {
  const onCodeCopied = useContext(CodeCopiedContext);
  const CodeBlock = useContext(CodeBlockContext);
  const masks = usePiiMasks();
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
  const renderImages = useContext(RenderImagesContext);
  const { t } = useTranslation('common');
  if (!renderImages) {
    return (
      <span className="text-muted-foreground">
        {t('markdown.imagePlaceholder')}
      </span>
    );
  }
  return <img src={src} alt={alt ?? ''} title={title} />;
}

function MarkdownPre({
  children,
  'data-reveal-part': part,
}: Readonly<TableComponentProps & { 'data-reveal-part'?: string }>) {
  return (
    <div className="my-4" data-speech-text="" data-reveal-part={part}>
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
  const isLegalReference = legalReference === 'true';
  if (urlReference === 'true') {
    return <UrlReferenceInline href={href}>{children}</UrlReferenceInline>;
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

function remarkPluginsFor(isStreaming: boolean) {
  return isStreaming ? STREAMING_REMARK_PLUGINS : REMARK_PLUGINS;
}

function Markdown({
  children,
  codeBlock = DefaultCodeBlock,
  className = '',
  isStreaming = false,
  animateText = isStreaming,
  renderLegalReferences = false,
  renderSourceCitations = false,
  renderUrlReferences = false,
  renderImages = true,
  onCodeCopied,
}: Readonly<MarkdownProps>) {
  const { prepared, references } = prepareMarkdown(
    children,
    renderUrlReferences,
    renderSourceCitations,
  );
  const { revealWords, rootProps } = useStreamingWordReveal(animateText);
  const rehypePlugins = resolveRehypePlugins(
    renderLegalReferences,
    renderSourceCitations,
    prepared.separator,
    references,
  );
  return (
    <div
      {...rootProps}
      className={`text leading-relaxed prose prose-sm max-w-none dark:prose-invert ${className}`}
    >
      <RenderImagesContext.Provider value={renderImages}>
        <CodeBlockContext.Provider value={codeBlock}>
          <CodeCopiedContext.Provider value={onCodeCopied}>
            <ReactMarkdown
              remarkPlugins={remarkPluginsFor(isStreaming)}
              rehypePlugins={
                revealWords
                  ? [...rehypePlugins, rehypeRevealWords]
                  : rehypePlugins
              }
              components={COMPONENTS}
            >
              {prepared.markdown}
            </ReactMarkdown>
          </CodeCopiedContext.Provider>
        </CodeBlockContext.Provider>
      </RenderImagesContext.Provider>
    </div>
  );
}

const MAX_DELAY_MS = 480;
const FADE_MS = 780;

function useStreamingWordReveal(isStreaming: boolean) {
  const root = useRef<HTMLDivElement>(null);
  const nextStart = useRef(0);
  const [revealWords, setRevealWords] = useState(isStreaming);
  useLayoutEffect(() => {
    if (!root.current || !revealWords) return;
    const nodes = root.current.querySelectorAll<HTMLElement>(
      '[data-reveal-word]:not([style]), [data-reveal-part]:not([style])',
    );
    if (!nodes.length) return;

    nextStart.current = scheduleReveal(nodes, nextStart.current);
  });

  useEffect(() => {
    if (isStreaming) {
      setRevealWords(true);
      return;
    }
    if (!revealWords) return;

    // Let newly inserted words finish the CSS animation before unwrapping them.
    const timer = window.setTimeout(
      () => {
        // Block nodes survive the transition back to plain Markdown.
        root.current?.querySelectorAll('[data-reveal-part]').forEach((part) => {
          part.removeAttribute('style');
        });
        setRevealWords(false);
      },
      MAX_DELAY_MS + FADE_MS + 50,
    );
    return () => window.clearTimeout(timer);
  }, [isStreaming, revealWords]);
  const active = isStreaming || revealWords;
  return {
    rootProps: { ref: root, 'data-revealing': active || undefined },
    revealWords: active,
  };
}

function scheduleReveal(nodes: NodeListOf<HTMLElement>, nextStart: number) {
  // Markers share the next word's slot without slowing down the text.
  let wordCount = 0;
  nodes.forEach((node) => {
    if (node.dataset.revealPart !== 'marker') wordCount++;
  });
  const now = performance.now();
  const delay = Math.max(0, nextStart - now);
  const spacing = Math.min(42, (MAX_DELAY_MS - delay) / (wordCount + 4));
  let index = 0;
  nodes.forEach((node) => {
    node.style.animationDelay = `${delay + index * spacing}ms`;
    node.style.animationDuration = `${FADE_MS}ms`;
    if (node.dataset.revealPart !== 'marker') index++;
  });
  return now + delay + wordCount * spacing;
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

export default memo(Markdown);
