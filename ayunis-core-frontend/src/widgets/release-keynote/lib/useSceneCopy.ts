import { useTranslation } from 'react-i18next';

/** The copy of one scene, from `keynotes.<keynote key>.<scene id>`. */
export function useSceneCopy(keynoteKey: string, sceneId: string) {
  const { t } = useTranslation('release-keynotes');
  return (field: string) => t(`keynotes.${keynoteKey}.${sceneId}.${field}`);
}
