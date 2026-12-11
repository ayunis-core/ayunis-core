import { memo, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import {
  MessageContent,
  type MessageContentProps,
  type InlineRenderers,
} from '@ayunis/ui/blocks/message-content';
import DefaultCodeBlock, {
  type CodeBlockProps,
} from '@/conversation/shared/ui/markdown/Codeblock';
import PiiMaskInline from '@/conversation/shared/ui/markdown/PiiMaskInline';
import SpeakerName from '@/conversation/shared/ui/markdown/SpeakerName';
import SourceCitationInline from '@/conversation/shared/ui/markdown/SourceCitationInline';
import UrlReferenceInline from '@/conversation/shared/ui/markdown/UrlReferenceInline';
import { usePiiMasks } from '@/conversation/shared/ui/markdown/pii-mask-context';

const RENDERERS: InlineRenderers = {
  PiiToken: PiiMaskInline,
  Speaker: SpeakerName,
  SourceCitation: SourceCitationInline,
  UrlReference: UrlReferenceInline,
};
export type MarkdownProps = Omit<
  MessageContentProps,
  'renderers' | 'masks' | 'imagePlaceholder' | 'codeBlock'
> & { readonly codeBlock?: ComponentType<CodeBlockProps> };

function Markdown({
  codeBlock = DefaultCodeBlock,
  ...props
}: Readonly<MarkdownProps>) {
  const masks = usePiiMasks();
  const { t } = useTranslation('common');
  return (
    <MessageContent
      {...props}
      renderers={RENDERERS}
      masks={masks}
      imagePlaceholder={t('markdown.imagePlaceholder')}
      codeBlock={codeBlock}
    />
  );
}
export default memo(Markdown);
