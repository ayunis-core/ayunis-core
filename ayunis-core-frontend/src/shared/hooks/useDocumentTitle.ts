import { useEffect } from 'react';

const APP_TITLE = 'Ayunis Core';

/** Names the browser tab after the open page, for tabs and screen readers. */
export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title} – ${APP_TITLE}` : APP_TITLE;
    return () => {
      document.title = APP_TITLE;
    };
  }, [title]);
}
