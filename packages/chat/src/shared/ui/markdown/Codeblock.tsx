import { useTranslation } from 'react-i18next';
import {
  CodeBlock,
  type CodeBlockProps as BlockProps,
} from '@ayunis/ui/blocks/code-block';

export type CodeBlockProps = Omit<BlockProps, 'copyLabel'>;

export default function ChatCodeBlock(props: Readonly<CodeBlockProps>) {
  const { t } = useTranslation('chat');
  return <CodeBlock {...props} copyLabel={t('chat.copyToClipboard')} />;
}
