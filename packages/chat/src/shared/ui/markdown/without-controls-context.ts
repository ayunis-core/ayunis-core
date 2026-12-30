import { createContext } from 'react';

/**
 * Text inside a button or that is only read, copied or announced: links,
 * citations and names in it aren't controls.
 */
export const WithoutControlsContext = createContext(false);
