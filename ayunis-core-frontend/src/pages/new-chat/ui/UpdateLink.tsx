import type { ComponentProps, MouseEvent } from 'react';
import type { WebChatLinks, WebChatTarget } from '@/widgets/chat-input';

type UpdateLinkProps = Omit<ComponentProps<'a'>, 'href'> & {
  readonly to: WebChatTarget;
  readonly links: WebChatLinks;
};

function opensElsewhere(event: MouseEvent<HTMLAnchorElement>) {
  return (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  );
}

/**
 * A link to an update. A plain click navigates in the app; a modified click
 * opens the address like any link.
 */
export function UpdateLink({
  to,
  links,
  onClick,
  ...props
}: Readonly<UpdateLinkProps>) {
  return (
    <a
      {...props}
      href={links.hrefFor(to)}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || opensElsewhere(event)) return;
        event.preventDefault();
        links.onNavigate(to);
      }}
    />
  );
}
