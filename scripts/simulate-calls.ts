/**
 * Devnet demo harness (PRD §8 "Devnet demo", §12 Day 10).
 *
 * Sends N transactions to a deployed program, injecting a configurable failure
 * rate, so the dashboard, metrics, and alerts can be exercised against a real
 * on-chain program. Requires the Solana toolchain only insofar as you need a
 * funded devnet keypair and a deployed program; this script itself talks to the
 * RPC directly via @solana/web3.js.
 *
 * Each transaction invokes `programId` with instruction data that begins with
 * the given discriminator. "Failures" are produced by appending bytes that the
 * program rejects (e.g. an out-of-range amount) at the configured rate — adjust
 * `corruptData` to match your test program's validation.
 *
 * Usage:
 *   tsx scripts/simulate-calls.ts \
 *     --program <PROGRAM_ID> --keypair ~/.config/solana/id.json \
 *     --discriminator <hex8> --count 50 --failure-rate 0.12
 */
import { readFileSync } from "node:fs";
import {
  Connection,
  Keypair,
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";

interface Args {
  program: string;
  keypair: string;
  discriminator: string;
  count: number;
  failureRate: number;
  rpc: string;
}

function parseArgs(): Args {
  const a = process.argv.slice(2);
  const get = (flag: string, def?: string) => {
    const i = a.indexOf(flag);
    return i >= 0 ? a[i + 1]! : def;
  };
  const program = get("--program");
  const discriminator = get("--discriminator");
  if (!program || !discriminator) {
    console.error("required: --program <id> --discriminator <hex8>");
    process.exit(1);
  }
  return {
    program,
    discriminator,
    keypair: get("--keypair", `${process.env.HOME}/.config/solana/id.json`)!,
    count: Number(get("--count", "50")),
    failureRate: Number(get("--failure-rate", "0.12")),
    rpc: get("--rpc", "https://api.devnet.solana.com")!,
  };
}

function loadKeypair(path: string): Keypair {
  const secret = JSON.parse(readFileSync(path, "utf8")) as number[];
  return Keypair.fromSecretKey(Uint8Array.from(secret));
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/^0x/, "");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

async function main() {
  const args = parseArgs();
  const conn = new Connection(args.rpc, "confirmed");
  const payer = loadKeypair(args.keypair);
  const programId = new PublicKey(args.program);
  const disc = hexToBytes(args.discriminator);

  console.log(`simulating ${args.count} calls to ${args.program} (failure rate ${args.failureRate})`);
  let ok = 0;
  let failed = 0;

  for (let i = 0; i < args.count; i++) {
    const shouldFail = (i % Math.round(1 / args.failureRate)) === 0 && args.failureRate > 0;
    // Append a valid-ish or deliberately-invalid payload.
    const payload = shouldFail ? corruptData() : new Uint8Array([0, 0, 0, 0]);
    const data = Buffer.from([...disc, ...payload]);

    const ix = new TransactionInstruction({
      programId,
      keys: [{ pubkey: payer.publicKey, isSigner: true, isWritable: true }],
      data,
    });
    const { blockhash } = await conn.getLatestBlockhash();
    const msg = new TransactionMessage({
      payerKey: payer.publicKey,
      recentBlockhash: blockhash,
      instructions: [ix],
    }).compileToV0Message();
    const tx = new VersionedTransaction(msg);
    tx.sign([payer]);

    try {
      const sig = await conn.sendTransaction(tx, { skipPreflight: true });
      await conn.confirmTransaction(sig, "confirmed");
      ok++;
      process.stdout.write(".");
    } catch {
      failed++;
      process.stdout.write("x");
    }
  }
  console.log(`\ndone — sent: ${args.count}, landed: ${ok}, failed: ${failed}`);
}

/** Bytes intended to trip the test program's validation (customize per program). */
function corruptData(): Uint8Array {
  return new Uint8Array([255, 255, 255, 255]);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
