/**
 * Canonical types shared across the Argus pipeline.
 *
 * The raw transaction shape mirrors the JSON returned by Solana's
 * `getTransaction` RPC (encoding "json", maxSupportedTransactionVersion: 0).
 * LaserStream payloads are normalised into this same shape by the stream
 * source so the parser never has to know where a transaction came from.
 */

export type Network = "mainnet" | "devnet";

/** Invocation outcome, per PRD §14 (Definition of a failed invocation). */
export type InvocationStatus = "success" | "failed" | "rolled_back";

/** Solana `getTransaction` error union (subset we care about). */
export type TransactionError =
  | null
  | { InstructionError: [number, InstructionErrorDetail] }
  | Record<string, unknown>;

export type InstructionErrorDetail =
  | string // e.g. "InvalidAccountData"
  | { Custom: number } // program-defined error code
  | Record<string, unknown>;

export interface RawCompiledInstruction {
  programIdIndex: number;
  /** Base58-encoded instruction data. */
  data: string;
  accounts: number[];
}

export interface RawMessage {
  accountKeys: string[];
  instructions: RawCompiledInstruction[];
  header?: {
    numRequiredSignatures: number;
    numReadonlySignedAccounts: number;
    numReadonlyUnsignedAccounts: number;
  };
}

export interface RawTransactionMeta {
  err: TransactionError;
  fee: number;
  computeUnitsConsumed?: number;
  logMessages?: string[] | null;
  /** v0 transactions resolve extra keys from address lookup tables. */
  loadedAddresses?: { writable: string[]; readonly: string[] };
}

/**
 * Normalised transaction. `accountKeys` MUST already include any
 * loaded-addresses (writable then readonly) appended after the static keys,
 * matching the order Solana uses to resolve `programIdIndex`/`accounts`.
 */
export interface RawTransaction {
  signature: string;
  slot: number;
  blockTime: number | null;
  message: RawMessage;
  meta: RawTransactionMeta;
}

/** One resolved invocation of the monitored program within a transaction. */
export interface ParsedInvocation {
  programId: string;
  signature: string;
  /** 0-based index among the monitored program's top-level invocations. */
  invocationIndex: number;
  slot: number;
  /** First 8 bytes (or fewer) of instruction data, lowercase hex. */
  discriminator: string;
  /** Human name if the IDL resolves it, else `ix_<disc8>`. */
  instructionName: string;
  status: InvocationStatus;
  /** Program error code/name when failed, else null. */
  errorCode: string | null;
  /** CU attributed to this invocation; 0 for failed/rolled_back. */
  computeUnits: number;
  /** Fee payer (PRD treats this as the caller). */
  caller: string;
  blockTime: number | null;
}
