import { useMemo } from 'react';

/**
 * The same object for as long as its content is the same: a chart animates
 * anew whenever its data is another object.
 */
export function useStableData<Data>(data: Data): Data {
  const json = JSON.stringify(data);
  return useMemo(() => JSON.parse(json) as Data, [json]);
}
