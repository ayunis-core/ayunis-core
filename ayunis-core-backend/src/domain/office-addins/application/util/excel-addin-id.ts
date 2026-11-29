import { deploymentAddinId } from './deployment-addin-id';

const EXCEL_ADDIN_ID_NAMESPACE = 'f2db59e8-5968-4f6b-9d2a-1cbcd6e53453';

export function excelAddinId(baseUrl: string): string {
  return deploymentAddinId(EXCEL_ADDIN_ID_NAMESPACE, baseUrl);
}
