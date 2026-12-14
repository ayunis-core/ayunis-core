import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { ContextService } from 'src/common/context/services/context.service';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import { OrgMembersExportRepository } from 'src/iam/users/application/ports/org-members-export.repository.port';
import { UserRole } from 'src/common/context/role.object';
import { SystemRole } from 'src/common/context/system-role.enum';
import { ExportOrgMembersUseCase } from './export-org-members.use-case';

describe('ExportOrgMembersUseCase', () => {
  let useCase: ExportOrgMembersUseCase;
  let repository: { findMembersAndOpenInvites: jest.Mock };
  const orgId = randomUUID();
  const contextValues: Record<string, unknown> = {};
  const context = { get: jest.fn((key: string) => contextValues[key]) };

  function signInAs(role: UserRole): void {
    Object.assign(contextValues, {
      userId: randomUUID(),
      orgId,
      role,
      systemRole: SystemRole.CUSTOMER,
    });
  }

  beforeEach(async () => {
    jest.useFakeTimers({ now: new Date('2026-12-14T12:00:00.000Z') });
    repository = { findMembersAndOpenInvites: jest.fn().mockResolvedValue([]) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExportOrgMembersUseCase,
        { provide: OrgMembersExportRepository, useValue: repository },
        { provide: ContextService, useValue: context },
      ],
    }).compile();
    useCase = module.get(ExportOrgMembersUseCase);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('writes a semicolon-delimited file with a BOM that German Excel opens in columns', async () => {
    signInAs(UserRole.ADMIN);
    repository.findMembersAndOpenInvites.mockResolvedValue([
      {
        kind: 'member',
        name: 'Jürgen Weiß',
        email: 'juergen@willich.de',
        role: UserRole.ADMIN,
        teams: ['Bauamt', 'Ordnungsamt'],
        isLocked: false,
      },
    ]);

    const csv = await useCase.execute();

    expect(csv.split('\n')).toEqual([
      '\uFEFF"Name";"E-Mail";"Rolle";"Teams";"Status"',
      '"Jürgen Weiß";"juergen@willich.de";"Administrator";"Bauamt, Ordnungsamt";"Aktiv"',
    ]);
  });

  it('labels locked members, open invitations and expired invitations', async () => {
    signInAs(UserRole.ADMIN);
    repository.findMembersAndOpenInvites.mockResolvedValue([
      {
        kind: 'member',
        name: 'Karla Gesperrt',
        email: 'karla@willich.de',
        role: UserRole.USER,
        teams: [],
        isLocked: true,
      },
      {
        kind: 'invite',
        email: 'lena@willich.de',
        role: UserRole.MANAGER,
        teams: [],
        expiresAt: new Date('2026-12-15T12:00:00.000Z'),
      },
      {
        kind: 'invite',
        email: 'malte@willich.de',
        role: UserRole.USER,
        teams: [],
        expiresAt: new Date('2026-12-13T12:00:00.000Z'),
      },
    ]);

    const csv = await useCase.execute();

    expect(csv.split('\n').slice(1)).toEqual([
      '"Karla Gesperrt";"karla@willich.de";"Benutzer";"";"Gesperrt"',
      '"";"lena@willich.de";"Manager";"";"Eingeladen"',
      '"";"malte@willich.de";"Benutzer";"";"Einladung abgelaufen"',
    ]);
  });

  it.each([UserRole.MANAGER, UserRole.USER])(
    'refuses the export to a %s',
    async (role) => {
      signInAs(role);

      await expect(useCase.execute()).rejects.toThrow(UnauthorizedAccessError);
    },
  );
});
