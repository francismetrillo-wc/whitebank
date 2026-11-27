import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const KEY_LENGTH = 64;
const SCHEME = 'scrypt';

/**
 * scrypt is slow on purpose. The asynchronous form runs on Node's worker
 * threads, so a burst of sign-in attempts cannot stop the API from answering
 * everyone else (the synchronous form would block its only request thread).
 */
function deriveKey(
  password: string,
  salt: Buffer,
  length: number,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, length, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

/**
 * Hashes a password with scrypt and a fresh random salt. The result,
 * "scrypt$<salt>$<hash>", is all that is ever stored.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await deriveKey(password, salt, KEY_LENGTH);
  return [SCHEME, salt.toString('base64url'), hash.toString('base64url')].join(
    '$',
  );
}

/** True when the password matches the stored hash. Compares in constant time. */
export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const [scheme, salt, hash] = stored.split('$');
  if (scheme !== SCHEME || !salt || !hash) return false;

  const expected = Buffer.from(hash, 'base64url');
  if (expected.length === 0) return false;

  const actual = await deriveKey(
    password,
    Buffer.from(salt, 'base64url'),
    expected.length,
  );
  return timingSafeEqual(actual, expected);
}
