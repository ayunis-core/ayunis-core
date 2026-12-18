import { CodeBlock, type CodeBlockProps } from '@/shared/ui/markdown';
import { useTheme } from '@/features/theme';

export default function ThemedCodeBlock(props: Readonly<CodeBlockProps>) {
  const { resolvedTheme } = useTheme();
  return <CodeBlock {...props} isDark={resolvedTheme === 'dark'} />;
}
