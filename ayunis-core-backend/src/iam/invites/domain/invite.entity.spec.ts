import type { UUID } from 'crypto';
import { InviteStatus } from './invite-status.enum';
import { Invite } from './invite.entity';
import {
  InviteAlreadyAcceptedError,
  InviteNotExpiredError,
} from './invite.errors';
import { UserRole } from 'src/common/context/role.object';

describe(Invite.name, () => {
  it('keeps the unique teams selected for the invited user', () => {
    const researchId = '11111111-1111-1111-1111-111111111111' as UUID;
    const operationsId = '22222222-2222-2222-2222-222222222222' as UUID;

    const invite = new Invite({
      email: 'ada@example.com',
      orgId: '33333333-3333-3333-3333-333333333333',
      role: UserRole.USER,
      expiresAt: new Date('2030-01-01T00:00:00.000Z'),
      teamIds: [researchId, operationsId, researchId],
    });

    expect(invite.teamIds).toEqual([researchId, operationsId]);
  });

  it('defaults to no teams for existing invitation flows', () => {
    const invite = new Invite({
      email: 'grace@example.com',
      orgId: '33333333-3333-3333-3333-333333333333',
      role: UserRole.USER,
      expiresAt: new Date('2030-01-01T00:00:00.000Z'),
    });

    expect(invite.teamIds).toEqual([]);
  });

  it('is still pending 1 ms before expiresAt and expired from that instant on', () => {
    const expiresAt = new Date('2026-06-01T12:00:00.000Z');
    const invite = new Invite({
      email: 'ada@example.com',
      orgId: '33333333-3333-3333-3333-333333333333',
      role: UserRole.USER,
      expiresAt,
    });

    expect(invite.status(new Date(expiresAt.getTime() - 1))).toBe(
      InviteStatus.PENDING,
    );
    expect(invite.status(expiresAt)).toBe(InviteStatus.EXPIRED);
  });

  describe('assertCanBeResent', () => {
    const now = new Date('2026-06-01T12:00:00.000Z');
    const past = new Date('2026-05-01T12:00:00.000Z');
    const future = new Date('2026-07-01T12:00:00.000Z');

    function invite(dates: { expiresAt: Date; acceptedAt?: Date }): Invite {
      return new Invite({
        email: 'ada@example.com',
        orgId: '33333333-3333-3333-3333-333333333333',
        role: UserRole.USER,
        ...dates,
      });
    }

    it('refuses to replace an accepted invite, even after its expiry', () => {
      expect(() =>
        invite({ expiresAt: past, acceptedAt: past }).assertCanBeResent(now),
      ).toThrow(InviteAlreadyAcceptedError);
    });

    it('refuses to replace an invite that is still valid', () => {
      expect(() =>
        invite({ expiresAt: future }).assertCanBeResent(now),
      ).toThrow(InviteNotExpiredError);
    });
  });
});
