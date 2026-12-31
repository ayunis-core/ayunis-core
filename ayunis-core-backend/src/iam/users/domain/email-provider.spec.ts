import { authenticationConfig } from 'src/config/authentication.config';
import { findBlockedEmailProvider } from 'src/iam/users/domain/email-provider';

describe('findBlockedEmailProvider', () => {
  const blockedProviders = authenticationConfig().emailProviderBlacklist;

  it.each([
    ['a@gmail.com', 'gmail'],
    ['a@GMX.de', 'gmx'],
    ['a@gmx.net', 'gmx'],
    ['a@yahoo.de', 'yahoo'],
    ['a@yahoo.co.uk', 'yahoo'],
    ['a@yahoo.com.br', 'yahoo'],
    ['a@mail.de', 'mail'],
    ['a@web.de', 'web'],
    ['a@me.com', 'me'],
    ['a@t-online.de', 't-online'],
  ])('blocks %s whatever its case or public ending', (email, provider) => {
    expect(findBlockedEmailProvider(email, blockedProviders)).toBe(provider);
  });

  it.each([
    ['a@mail.yahoo.com', 'yahoo'],
    ['shop@max.fastmail.com', 'fastmail'],
  ])('blocks %s, a subdomain of a provider', (email, provider) => {
    expect(findBlockedEmailProvider(email, blockedProviders)).toBe(provider);
  });

  it('blocks a provider behind a quoted local part that contains an @', () => {
    expect(findBlockedEmailProvider('"a@b"@gmail.com', blockedProviders)).toBe(
      'gmail',
    );
  });

  it.each([
    'a@mail.stadt-muster.de',
    'a@web.stadt-muster.de',
    'a@outlook.firma.de',
    'a@mail.firma.co.uk',
    'a@firma.me.uk',
    'a@stadt-gmail.de',
    'gmail@ayunis.de',
  ])("allows %s, an organization's own domain", (email) => {
    expect(findBlockedEmailProvider(email, blockedProviders)).toBeNull();
  });
});
