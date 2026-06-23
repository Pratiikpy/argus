import { sha256 } from "js-sha256";
import { toHex } from "./discriminator.js";

/**
 * Minimal Anchor IDL shape. Supports both the modern format (Anchor >= 0.30,
 * where each instruction carries an explicit `discriminator` byte array) and
 * the legacy format, where the discriminator is derived from the name.
 */
export interface AnchorIdl {
  instructions?: Array<{ name: string; discriminator?: number[] }>;
  errors?: Array<{ code: number; name: string; msg?: string }>;
  metadata?: { name?: string; address?: string };
  name?: string;
}

export class IdlResolver {
  /** discriminator hex -> instruction name */
  private readonly nameByDisc = new Map<string, string>();
  /** custom error code -> error name */
  private readonly errorByCode = new Map<number, string>();

  constructor(idl?: AnchorIdl | null) {
    if (idl) this.load(idl);
  }

  load(idl: AnchorIdl): void {
    for (const ix of idl.instructions ?? []) {
      const disc = ix.discriminator
        ? toHex(Uint8Array.from(ix.discriminator))
        : legacyDiscriminator(ix.name);
      this.nameByDisc.set(disc, ix.name);
    }
    for (const e of idl.errors ?? []) {
      this.errorByCode.set(e.code, e.name);
    }
  }

  /** Resolve a discriminator to a human name, or undefined if unknown. */
  resolveName(discriminator: string): string | undefined {
    return this.nameByDisc.get(discriminator);
  }

  /** Resolve a custom program error code to its IDL name, if present. */
  resolveErrorName(code: number): string | undefined {
    return this.errorByCode.get(code);
  }

  get size(): number {
    return this.nameByDisc.size;
  }
}

/**
 * Legacy Anchor discriminator: first 8 bytes of sha256("global:<name>").
 * Used when an IDL instruction omits an explicit discriminator.
 */
export function legacyDiscriminator(name: string): string {
  const hash = sha256.array(`global:${name}`);
  return toHex(Uint8Array.from(hash.slice(0, 8)));
}

/** Structural validation for an uploaded IDL JSON (PRD Flow 4, step 4). */
export function validateIdl(value: unknown): value is AnchorIdl {
  if (typeof value !== "object" || value === null) return false;
  const idl = value as Record<string, unknown>;
  if (idl.instructions !== undefined && !Array.isArray(idl.instructions)) {
    return false;
  }
  if (Array.isArray(idl.instructions)) {
    for (const ix of idl.instructions) {
      if (typeof ix !== "object" || ix === null) return false;
      if (typeof (ix as { name?: unknown }).name !== "string") return false;
    }
  }
  return true;
}
