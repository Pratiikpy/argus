import type { RawTransaction } from "../types.js";

/** Minimal JSON-RPC client for the two methods the polling source needs. */
export class SolanaRpc {
  private id = 0;

  constructor(
    private readonly url: string,
    private readonly commitment: "confirmed" | "finalized" = "confirmed",
  ) {}

  private async call<T>(method: string, params: unknown[]): Promise<T> {
    const res = await fetch(this.url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: ++this.id, method, params }),
    });
    if (!res.ok) {
      throw new Error(`RPC ${method} HTTP ${res.status}: ${await res.text()}`);
    }
    const json = (await res.json()) as { result?: T; error?: { message: string } };
    if (json.error) throw new Error(`RPC ${method}: ${json.error.message}`);
    return json.result as T;
  }

  /** Newest-first signatures for an address. */
  getSignaturesForAddress(
    address: string,
    opts: { limit?: number; until?: string; before?: string } = {},
  ): Promise<SignatureInfo[]> {
    return this.call<SignatureInfo[]>("getSignaturesForAddress", [
      address,
      { commitment: this.commitment, ...opts },
    ]);
  }

  /** Fetch and normalise a single transaction. Returns null if not found. */
  async getTransaction(signature: string): Promise<RawTransaction | null> {
    const raw = await this.call<RpcTransaction | null>("getTransaction", [
      signature,
      {
        encoding: "json",
        commitment: this.commitment,
        maxSupportedTransactionVersion: 0,
      },
    ]);
    return raw ? normalizeRpcTransaction(signature, raw) : null;
  }
}

export interface SignatureInfo {
  signature: string;
  slot: number;
  err: unknown;
  blockTime: number | null;
}

interface RpcTransaction {
  slot: number;
  blockTime: number | null;
  transaction: {
    message: {
      accountKeys: string[];
      instructions: Array<{ programIdIndex: number; accounts: number[]; data: string }>;
      header?: {
        numRequiredSignatures: number;
        numReadonlySignedAccounts: number;
        numReadonlyUnsignedAccounts: number;
      };
    };
  };
  meta: {
    err: unknown;
    fee: number;
    computeUnitsConsumed?: number;
    logMessages?: string[] | null;
    loadedAddresses?: { writable: string[]; readonly: string[] };
  } | null;
}

/**
 * Build the fully-resolved account-key list. For v0 transactions the message
 * carries only static keys; writable then readonly loaded addresses are
 * appended in the order the runtime uses to resolve indexes.
 */
export function normalizeRpcTransaction(
  signature: string,
  raw: RpcTransaction,
): RawTransaction {
  const meta = raw.meta;
  const staticKeys = raw.transaction.message.accountKeys;
  const loaded = meta?.loadedAddresses;
  const accountKeys = loaded
    ? [...staticKeys, ...loaded.writable, ...loaded.readonly]
    : staticKeys;

  return {
    signature,
    slot: raw.slot,
    blockTime: raw.blockTime,
    message: {
      accountKeys,
      instructions: raw.transaction.message.instructions,
      header: raw.transaction.message.header,
    },
    meta: {
      err: (meta?.err ?? null) as RawTransaction["meta"]["err"],
      fee: meta?.fee ?? 0,
      computeUnitsConsumed: meta?.computeUnitsConsumed,
      logMessages: meta?.logMessages ?? null,
      loadedAddresses: meta?.loadedAddresses,
    },
  };
}
