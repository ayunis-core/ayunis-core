import './onboarding-curtain.css';

interface OnboardingChapterProps {
  readonly lead: string;
  readonly highlight: string;
  readonly onContinue: () => void;
}

export function OnboardingChapter({
  lead,
  highlight,
  onContinue,
}: Readonly<OnboardingChapterProps>) {
  return (
    <button
      type="button"
      className="onboarding-curtain__screen onboarding-curtain__chapter"
      onClick={onContinue}
      data-testid="onboarding-curtain-chapter"
    >
      <h2 className="onboarding-curtain__title onboarding-curtain__title--chapter">
        {lead} <span className="onboarding-curtain__shimmer">{highlight}</span>
      </h2>
    </button>
  );
}
