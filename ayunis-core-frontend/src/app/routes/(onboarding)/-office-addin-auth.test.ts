import { describe, expect, it } from 'vitest';
import { SessionHandoffRequestDtoClient } from '@ayunis/api-client/schemas';
import { officeAddinAuth } from './-office-addin-auth';

describe('officeAddinAuth', () => {
  it('rejects a client identity from another Office surface', () => {
    expect(
      officeAddinAuth.excel.loginSearchSchema.safeParse({
        client: SessionHandoffRequestDtoClient.outlook,
      }).success,
    ).toBe(false);
    expect(
      officeAddinAuth.outlook.loginSearchSchema.safeParse({
        client: SessionHandoffRequestDtoClient.excel,
      }).success,
    ).toBe(false);
    expect(
      officeAddinAuth.outlook.handoffSearchSchema.safeParse({
        client: SessionHandoffRequestDtoClient.excel,
      }).success,
    ).toBe(false);
    expect(
      officeAddinAuth.word.handoffSearchSchema.safeParse({
        client: SessionHandoffRequestDtoClient.excel,
      }).success,
    ).toBe(false);
  });

  it('accepts each surface client and the explicit account-switch prompt', () => {
    expect(
      officeAddinAuth.excel.loginSearchSchema.safeParse({
        client: SessionHandoffRequestDtoClient.excel,
        prompt: 'login',
      }).success,
    ).toBe(true);
    expect(
      officeAddinAuth.outlook.handoffSearchSchema.safeParse({
        client: SessionHandoffRequestDtoClient.outlook,
      }).success,
    ).toBe(true);
    expect(
      officeAddinAuth.word.loginSearchSchema.safeParse({
        client: SessionHandoffRequestDtoClient.word,
        prompt: 'login',
      }).success,
    ).toBe(true);
  });
});
