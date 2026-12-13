import { Inject, Injectable } from '@nestjs/common';
import { ChatRunProfile } from 'src/domain/runs/application/services/run-profiles/chat-run-profile.service';
import type { OfficeRunProfile } from 'src/domain/runs/application/services/run-profiles/office-run-profile.service';
import { OFFICE_RUN_PROFILES } from 'src/domain/runs/application/services/run-profiles/office-run-profiles.provider';
import { RoutineRunProfile } from 'src/domain/runs/application/services/run-profiles/routine-run-profile.service';
import type { RunProfile } from 'src/domain/runs/application/models/run-profiles/run-profile.model';
import type { RunProfileId } from 'src/domain/runs/application/models/run-profiles/run-profile-input.model';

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
