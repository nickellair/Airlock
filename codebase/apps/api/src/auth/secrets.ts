import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  scrypt as scryptCallback,
  timingSafeEqual,
  type ScryptOptions,
} from "node:crypto";
import { promisify } from "node:util";

/**
 * `promisify` resolves to the first of scrypt's overloads, which has no
 * options argument — so the cost parameters would be silently untyped.
 * Naming the signature here is what makes passing them a compile error when
 * it is wrong rather than a runtime surprise.
 */
const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  keyLength: number,
  options: ScryptOptions,
) => Promise<Buffer>;

/**
 * The three secrets this product handles, and why each gets a different
 * treatment. They are not interchangeable and using one recipe for all three
 * would be wrong in two directions at once.
 *
 *  - **Passwords** are low-entropy and chosen by people, so they need a slow
 *    hash with a per-password salt: scrypt. Node has it built in, which is
 *    why there is no argon2 or bcrypt dependency here — both are native
 *    modules that have to compile on every machine and in every image, and
 *    scrypt from the standard library is strong enough for a credential that
 *    is optional in the first place.
 *  - **Sign-in codes** are six digits — a million possibilities — so no hash
 *    of one is safe in a database on its own. They get an HMAC under
 *    AUTH_SECRET, which the database does not contain.
 *  - **Session tokens** are 256 random bits, so there is no dictionary to
 *    try and a slow hash would only mean a slow hash on every request.
 *    SHA-256 is correct here.
 */

// --- passwords -------------------------------------------------------------

/**
 * scrypt parameters.
 *
 * N=2^15 with r=8 is the cost OWASP suggests at the time of writing, and
 * takes roughly 100ms here — slow enough to matter against a stolen database,
 * fast enough that nobody waits on a sign-in. They are stored *in* the hash,
 * so raising them later does not invalidate existing passwords.
 */
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, keyLength: 64 } as const;

/** `scrypt$N$r$p$salt$hash`, all base64url. Self-describing on purpose. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await derive(password, salt, SCRYPT);

  return [
    "scrypt",
    SCRYPT.N,
    SCRYPT.r,
    SCRYPT.p,
    salt.toString("base64url"),
    derived.toString("base64url"),
  ].join("$");
}

/**
 * Check a password against a stored hash.
 *
 * Reads the cost parameters back out of the hash rather than assuming the
 * current ones, so a hash written under older settings still verifies. False
 * for anything unparseable: a corrupt hash must not accidentally match.
 */
export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;

  const [, rawN, rawR, rawP, rawSalt, rawHash] = parts;
  const N = Number(rawN);
  const r = Number(rawR);
  const p = Number(rawP);
  if (!Number.isSafeInteger(N) || !Number.isSafeInteger(r) || !Number.isSafeInteger(p)) {
    return false;
  }

  const expected = Buffer.from(rawHash!, "base64url");
  const derived = await derive(password, Buffer.from(rawSalt!, "base64url"), {
    N,
    r,
    p,
    keyLength: expected.length,
  });

  return equal(derived, expected);
}

async function derive(
  password: string,
  salt: Buffer,
  { N, r, p, keyLength }: { N: number; r: number; p: number; keyLength: number },
): Promise<Buffer> {
  // Node's default maxmem is 32MB, which N=2^15, r=8 exceeds (128*N*r ≈ 32MB
  // plus overhead). Without this the call throws rather than hashing.
  return scrypt(password, salt, keyLength, {
    N,
    r,
    p,
    maxmem: 256 * 1024 * 1024,
  });
}

// --- sign-in codes ---------------------------------------------------------

/**
 * Six digits, uniformly distributed, including ones that start with a zero.
 *
 * `randomInt` is the cryptographic generator, not `Math.random`: a guessable
 * code is the whole account. Padded to six characters because 1234 is as
 * valid a code as 912345 and the person types what the email says.
 */
export function generateSignInCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

/** Keyed so the stored value is useless without AUTH_SECRET. */
export function hashSignInCode(code: string, secret: string): string {
  return createHmac("sha256", secret).update(code).digest("base64url");
}

// --- session tokens --------------------------------------------------------

/** 256 bits. Opaque to everyone, including us: it carries no claims. */
export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

// --- comparison ------------------------------------------------------------

/**
 * Constant-time comparison for anything secret.
 *
 * `timingSafeEqual` throws on a length mismatch, which would itself leak the
 * length, so the lengths are checked first and the answer is the same shape
 * either way.
 */
export function equal(a: Buffer | string, b: Buffer | string): boolean {
  const left = Buffer.isBuffer(a) ? a : Buffer.from(a);
  const right = Buffer.isBuffer(b) ? b : Buffer.from(b);

  return left.length === right.length && timingSafeEqual(left, right);
}
