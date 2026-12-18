import { MessageImage } from '@/widgets/chat-messages/ui/MessageImage';
import { useApiImageSrc } from '@/widgets/chat-messages/api/use-api-image-src.ts';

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
