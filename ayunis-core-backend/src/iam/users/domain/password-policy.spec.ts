import { isAcceptablePassword } from 'src/iam/users/domain/password-policy';

describe('isAcceptablePassword', () => {
  it('accepts eight characters with upper case, lower case and a digit', () => {
    expect(isAcceptablePassword('Rathaus1')).toBe(true);
  });

  it.each([
    ['shorter than eight characters', 'Rathau1'],
    ['without an upper case letter', 'rathaus1'],
    ['without a lower case letter', 'RATHAUS1'],
    ['without a digit', 'Rathausx'],
  ])('rejects a password %s', (_reason, password) => {
    expect(isAcceptablePassword(password)).toBe(false);
  });
});
