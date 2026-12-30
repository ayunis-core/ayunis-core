import { findBlockedEmailProvider } from 'src/iam/users/domain/email-provider';

describe('findBlockedEmailProvider', () => {
  const blockedProviders = ['gmail', 'gmx', 't-online'];

  it.each([
    ['x@gmail.com', 'gmail'],
    ['x@Gmail.com', 'gmail'],
    ['x@GMX.net', 'gmx'],
    ['x@gmx.co.uk', 'gmx'],
    ['x@t-online.de', 't-online'],
  ])('blocks %s whatever its case or country', (email, provider) => {
    expect(findBlockedEmailProvider(email, blockedProviders)).toBe(provider);
  });

  it.each(['x@stadt-gmail.de', 'x@post.gmail.example.de', 'gmail@ayunis.de'])(
    'allows %s, which only contains a blocked name elsewhere',
    (email) => {
      expect(findBlockedEmailProvider(email, blockedProviders)).toBeNull();
    },
  );
});
