import { MessageImage } from '@/conversation/widgets/message-list/ui/MessageImage';
import { useApiImageSrc } from '@/conversation/widgets/message-list/api/use-api-image-src.ts';

/** An image the user sent, loaded with the surface's credentials. */
export function ConversationMessageImage({
  threadId,
  messageId,
  index,
  altText,
}: Readonly<{
  threadId: string;
  messageId: string;
  index: number;
  altText?: string;
}>) {
  const src = useApiImageSrc(
    `/threads/${threadId}/messages/${messageId}/images/${index}`,
  );
  return <MessageImage imageUrl={src} altText={altText} />;
}
