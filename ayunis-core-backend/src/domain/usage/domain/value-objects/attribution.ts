import type { UUID } from 'crypto';

export enum AttributionType {
  USER = 'user',
  API_KEY = 'api_key',
  ORGANIZATION = 'organization',
}

/**
 * Whom a usage entry is attributed to. The organization always pays; the
 * attribution decides whose personal or team credit limits and reports the
 * entry counts towards. A user or API key that has since been deleted keeps
 * its attribution with a `null` id.
 */
export abstract class Attribution {
  abstract readonly type: AttributionType;

  static user(userId: UUID): UserAttribution {
    return new UserAttribution(userId);
  }

  static apiKey(apiKeyId: UUID): ApiKeyAttribution {
    return new ApiKeyAttribution(apiKeyId);
  }

  static organization(): OrganizationAttribution {
    return new OrganizationAttribution();
  }
}

export class UserAttribution extends Attribution {
  readonly type = AttributionType.USER;

  constructor(public readonly userId: UUID | null) {
    super();
  }
}

export class ApiKeyAttribution extends Attribution {
  readonly type = AttributionType.API_KEY;

  constructor(public readonly apiKeyId: UUID | null) {
    super();
  }
}

export class OrganizationAttribution extends Attribution {
  readonly type = AttributionType.ORGANIZATION;
}
