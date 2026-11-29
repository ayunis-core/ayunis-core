import type { KeynoteScene } from '@/widgets/release-keynote/model/release-keynote';
import { FeatureScene } from './scenes/FeatureScene';
import { FinaleScene } from './scenes/FinaleScene';
import { HeroScene } from './scenes/HeroScene';
import { SplitScene } from './scenes/SplitScene';
import { StatementScene } from './scenes/StatementScene';

interface KeynoteSceneViewProps {
  keynoteKey: string;
  scene: KeynoteScene;
  active: boolean;
}

export function KeynoteSceneView({
  keynoteKey,
  scene,
  active,
}: Readonly<KeynoteSceneViewProps>) {
  const props = { keynoteKey, active };
  switch (scene.type) {
    case 'hero':
      return <HeroScene {...props} scene={scene} />;
    case 'feature':
      return <FeatureScene {...props} scene={scene} />;
    case 'split':
      return <SplitScene {...props} scene={scene} />;
    case 'statement':
      return <StatementScene {...props} scene={scene} />;
    case 'finale':
      return <FinaleScene {...props} scene={scene} />;
  }
}
