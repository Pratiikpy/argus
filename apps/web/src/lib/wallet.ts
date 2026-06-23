// Lightweight wallet connect using the browser-injected providers (Phantom,
// Solflare, Backpack). Argus only needs the public key — verification is a
// read-only on-chain check against the program's upgrade authority, so no
// message signing or transaction approval is requested.

interface InjectedProvider {
  isPhantom?: boolean;
  connect: (opts?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey: { toString(): string } }>;
  publicKey?: { toString(): string } | null;
}

function providerFor(wallet: string): InjectedProvider | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as {
    solana?: InjectedProvider;
    solflare?: InjectedProvider;
    backpack?: InjectedProvider;
  };
  switch (wallet.toLowerCase()) {
    case "phantom":
      return w.solana?.isPhantom ? w.solana : undefined;
    case "solflare":
      return w.solflare;
    case "backpack":
      return w.backpack;
    default:
      return w.solana;
  }
}

/** Connect and return the wallet's base58 public key, or null if unavailable. */
export async function connectWallet(wallet: string): Promise<string | null> {
  const provider = providerFor(wallet);
  if (!provider) return null;
  const res = await provider.connect();
  return res.publicKey.toString();
}

export function isWalletInstalled(wallet: string): boolean {
  return providerFor(wallet) !== undefined;
}
