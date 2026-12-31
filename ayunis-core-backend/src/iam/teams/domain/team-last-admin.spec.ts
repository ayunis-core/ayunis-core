import { randomUUID } from 'crypto';
import { UserRole } from 'src/common/context/role.object';
import { requiresAnotherAdmin } from './team-last-admin';
import { TeamMember } from './team-member.entity';

const memberWith = (role: UserRole) =>
  new TeamMember({ teamId: randomUUID(), userId: randomUUID(), role });

describe(requiresAnotherAdmin.name, () => {
  it.each([UserRole.USER, UserRole.MANAGER, null])(
    'protects the last admin when an admin becomes %s',
    (newRole) => {
      const member = memberWith(UserRole.ADMIN);

      expect(
        requiresAnotherAdmin({ member, newRole, actorManagesOrgWide: false }),
      ).toBe(true);
      expect(
        requiresAnotherAdmin({ member, newRole, actorManagesOrgWide: true }),
      ).toBe(false);
    },
  );

  it('does not block saving the last admin with an unchanged role', () => {
    expect(
      requiresAnotherAdmin({
        member: memberWith(UserRole.ADMIN),
        newRole: UserRole.ADMIN,
        actorManagesOrgWide: false,
      }),
    ).toBe(false);
  });
});
