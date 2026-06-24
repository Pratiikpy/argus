import bs58 from "bs58";

/**
 * Extract the instruction discriminator: the first 8 bytes (or fewer, if the
 * payload is shorter) of the instruction data, as lowercase hex.
 *
 * Anchor programs use an 8-byte discriminator = sha256("global:<name>")[0..8].
 * Native programs typically use a 1- or 4-byte tag; we still key on the leading
 * bytes so every instruction has a stable identifier even without an IDL.
 */
export function extractDiscriminator(base58Data: string): string {
  const bytes = bs58.decode(base58Data);
  const n = Math.min(8, bytes.length);
  return toHex(bytes.subarray(0, n));
}

export function toHex(bytes: Uint8Array): string {
  let out = "";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}

/** Fallback display name for an unresolved discriminator. */
export function fallbackName(discriminator: string): string {
  return `ix_${discriminator.slice(0, 8)}`;
}
