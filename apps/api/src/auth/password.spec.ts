import { hashPassword, verifyPassword } from './password';

describe('password hashing', () => {
  it('accepts the password it was made from', async () => {
    const stored = await hashPassword('demo-password');

    expect(await verifyPassword('demo-password', stored)).toBe(true);
  });

  it('refuses any other password', async () => {
    const stored = await hashPassword('demo-password');

    expect(await verifyPassword('demo-passwore', stored)).toBe(false);
    expect(await verifyPassword('', stored)).toBe(false);
  });

  it('never stores the password, and salts each hash differently', async () => {
    const first = await hashPassword('demo-password');
    const second = await hashPassword('demo-password');

    expect(first).not.toContain('demo-password');
    expect(first).not.toBe(second);
  });

  it('refuses a stored value that is not one of its own hashes', async () => {
    expect(await verifyPassword('demo-password', 'demo-password')).toBe(false);
    expect(await verifyPassword('demo-password', 'scrypt$$')).toBe(false);
    expect(await verifyPassword('demo-password', '')).toBe(false);
  });
});
