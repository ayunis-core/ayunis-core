import type { KeynoteScene } from '@/widgets/release-keynote/model/release-keynote';

export interface SceneProps<T extends KeynoteScene['type']> {
  keynoteKey: string;
  scene: Extract<KeynoteScene, { type: T }>;
  active: boolean;
}
