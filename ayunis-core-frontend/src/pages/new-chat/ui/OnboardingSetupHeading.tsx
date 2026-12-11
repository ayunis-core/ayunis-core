/** The title and explanation above a step of the admin's org setup. */
export function OnboardingSetupHeading({
  title,
  description,
}: Readonly<{ title: string; description: string }>) {
  return (
    <div className="onboarding-curtain__text">
      <h2 className="onboarding-curtain__title">{title}</h2>
      <p className="onboarding-curtain__subtitle">{description}</p>
    </div>
  );
}
