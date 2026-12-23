import { MessageImage } from './MessageImage';
import { useMessageImageSrc } from '#/widgets/message-list/api/use-message-image-src.ts';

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
  const src = useMessageImageSrc(threadId, messageId, index);
  return <MessageImage imageUrl={src} altText={altText} />;
}
