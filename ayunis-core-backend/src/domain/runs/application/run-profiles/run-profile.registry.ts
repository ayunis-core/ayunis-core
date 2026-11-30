import { Inject, Injectable } from '@nestjs/common';
import { ChatRunProfile } from 'src/domain/runs/application/run-profiles/chat-run-profile';
import type { OfficeRunProfile } from 'src/domain/runs/application/run-profiles/office-run-profile';
import { OFFICE_RUN_PROFILES } from 'src/domain/runs/application/run-profiles/office-run-profiles.provider';
import { RoutineRunProfile } from 'src/domain/runs/application/run-profiles/routine-run-profile';
import type { RunProfile } from 'src/domain/runs/application/run-profiles/run-profile';
import type { RunProfileId } from 'src/domain/runs/application/run-profiles/run-profile-input';

@Injectable()
export class RunProfileRegistry {
  private readonly profiles: ReadonlyMap<RunProfileId, RunProfile>;

  constructor(
    chatRunProfile: ChatRunProfile,
    @Inject(OFFICE_RUN_PROFILES)
    officeRunProfiles: readonly OfficeRunProfile[],
    routineRunProfile: RoutineRunProfile,
  ) {
    const profiles = [chatRunProfile, ...officeRunProfiles, routineRunProfile];
    this.profiles = new Map(profiles.map((profile) => [profile.id, profile]));
  }

  get(id: RunProfileId): RunProfile {
    const profile = this.profiles.get(id);
    if (!profile) throw new Error(`Run profile ${id} is not registered`);
    return profile;
  }
}
