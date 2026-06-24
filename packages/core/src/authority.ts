import { Connection, PublicKey } from "@solana/web3.js";

/**
 * BPF Upgradeable Loader. A program's upgrade authority lives in its
 * ProgramData account, derived as a PDA of [programId] under this loader.
 */
export const BPF_UPGRADEABLE_LOADER = new PublicKey(
  "BPFLoaderUpgradeab1e11111111111111111111111",
);

export interface AuthorityInfo {
  /** false when the program account does not exist on-chain. */
  exists: boolean;
  /** Upgrade authority (base58), or null if the program is immutable. */
  upgradeAuthority: string | null;
  isImmutable: boolean;
}

/**
 * Read a program's current upgrade authority entirely from chain (PRD §14
 * Program claim authorization): derive the ProgramData PDA, deserialize the
 * UpgradeableLoaderState::ProgramData variant, and return its
 * upgrade_authority_address. No signing required — read-only.
 *
 * ProgramData account layout:
 *   [0..4]   u32 enum tag (3 = ProgramData)
 *   [4..12]  u64 slot
 *   [12]     Option tag (0 = None/immutable, 1 = Some)
 *   [13..45] Pubkey (present only when Option tag == 1)
 */
export async function getUpgradeAuthority(
  rpcUrl: string,
  programId: string,
): Promise<AuthorityInfo> {
  const connection = new Connection(rpcUrl, "confirmed");
  const program = new PublicKey(programId);

  const programAccount = await connection.getAccountInfo(program);
  // A real program account is executable. Wallets and token mints exist but are
  // NOT executable — reject them as "not a deployed program" (PRD §6.1).
  if (!programAccount || !programAccount.executable) {
    return { exists: false, upgradeAuthority: null, isImmutable: true };
  }

  // Non-upgradeable (native or finalized) programs have no ProgramData PDA.
  if (!programAccount.owner.equals(BPF_UPGRADEABLE_LOADER)) {
    return { exists: true, upgradeAuthority: null, isImmutable: true };
  }

  const [programData] = PublicKey.findProgramAddressSync(
    [program.toBuffer()],
    BPF_UPGRADEABLE_LOADER,
  );
  const account = await connection.getAccountInfo(programData);
  if (!account) return { exists: true, upgradeAuthority: null, isImmutable: true };

  const data = account.data;
  const optionTag = data[12];
  if (optionTag !== 1) {
    return { exists: true, upgradeAuthority: null, isImmutable: true };
  }
  const authority = new PublicKey(data.subarray(13, 45)).toBase58();
  return { exists: true, upgradeAuthority: authority, isImmutable: false };
}

/**
 * Verify program ownership: does the connected wallet hold the program's
 * current upgrade authority? (PRD Flow 2.)
 */
export async function verifyOwnership(
  rpcUrl: string,
  programId: string,
  wallet: string,
): Promise<{ verified: boolean; info: AuthorityInfo }> {
  const info = await getUpgradeAuthority(rpcUrl, programId);
  return { verified: info.upgradeAuthority === wallet, info };
}
