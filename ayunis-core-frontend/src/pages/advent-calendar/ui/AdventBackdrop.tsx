import { AdventSkyStars, AdventTrees } from './AdventDecor';
import { AdventSnow } from './AdventSnow';

interface AdventBackdropProps {
  effectsOn: boolean;
}

export function AdventBackdrop({ effectsOn }: Readonly<AdventBackdropProps>) {
  return (
    <div aria-hidden className="advent-backdrop">
      <div className="advent-backdrop__wash" />
      <AdventSkyStars />
      <AdventTrees />
      {effectsOn && <AdventSnow />}
    </div>
  );
}
