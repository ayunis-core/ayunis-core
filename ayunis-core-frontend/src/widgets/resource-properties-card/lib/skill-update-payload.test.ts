import { describe, expect, it } from 'vitest';
import { skillUpdatePayload } from './skill-update-payload';

const data = {
  name: 'Beschlusssuche',
  shortDescription: 'Wenn nach Beschlüssen des Gemeinderats gefragt wird',
  instructions: 'Durchsuche die Ratsprotokolle.',
  requiredEnvironmentId: '4f1c2b9e-0000-4000-8000-000000000001',
};

describe('skillUpdatePayload', () => {
  it('leaves an unchanged environment out, so the stored one stays as it is', () => {
    expect(skillUpdatePayload(data, false)).not.toHaveProperty(
      'requiredEnvironmentId',
    );
  });

  it('sends an environment the user removed as null', () => {
    expect(
      skillUpdatePayload({ ...data, requiredEnvironmentId: null }, true),
    ).toMatchObject({ requiredEnvironmentId: null });
  });
});
