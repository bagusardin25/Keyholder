/** Network endpoints, explorer links and an RPC client that falls back across public providers. */
import { Networks, rpc } from '@stellar/stellar-sdk';
import { KeyholderError, type Network } from './types.ts';

export interface NetworkConfig {
  network: Network;
  passphrase: string;
  /** Tried in order. All are public and need no API key. */
  rpcUrls: string[];
  horizonUrl: string;
  explorerSegment: 'public' | 'testnet';
}

export const NETWORKS: Record<Network, NetworkConfig> = {
  mainnet: {
    network: 'mainnet',
    passphrase: Networks.PUBLIC,
    rpcUrls: [
      'https://mainnet.sorobanrpc.com',
      'https://soroban-rpc.mainnet.stellar.gateway.fm',
      'https://rpc.lightsail.network',
    ],
    horizonUrl: 'https://horizon.stellar.org',
    explorerSegment: 'public',
  },
  testnet: {
    network: 'testnet',
    passphrase: Networks.TESTNET,
    rpcUrls: ['https://soroban-testnet.stellar.org'],
    horizonUrl: 'https://horizon-testnet.stellar.org',
    explorerSegment: 'testnet',
  },
};

export function explorerUrl(
  network: Network,
  kind: 'contract' | 'account' | 'tx' | 'ledger',
  id: string | number,
): string {
  return `https://stellar.expert/explorer/${NETWORKS[network].explorerSegment}/${kind}/${id}`;
}

export function horizonAccountUrl(network: Network, account: string): string {
  return `${NETWORKS[network].horizonUrl}/accounts/${account}`;
}

export interface RpcOptions {
  rpcUrls?: string[];
  timeoutMs?: number;
}

/** What a public endpoint says when it gets too many requests at once. */
const BUSY = /\b(429|too many requests|rate limit)/i;
const BUSY_WAIT_MS = 1_000;

/** Runs each request against the configured RPCs in order until one answers. */
export class FallbackRpc {
  readonly urls: string[];
  private readonly servers: rpc.Server[];
  private readonly timeoutMs: number;
  /** URL that answered the most recent successful request. */
  lastUrl: string;

  constructor(
    readonly config: NetworkConfig,
    opts: RpcOptions = {},
  ) {
    this.urls = opts.rpcUrls?.length ? opts.rpcUrls : config.rpcUrls;
    this.servers = this.urls.map((u) => new rpc.Server(u, { allowHttp: u.startsWith('http://') }));
    this.timeoutMs = opts.timeoutMs ?? 10_000;
    this.lastUrl = this.urls[0] ?? '';
  }

  async call<T>(fn: (server: rpc.Server) => Promise<T>, again = true): Promise<T> {
    const errors: string[] = [];
    for (let i = 0; i < this.servers.length; i++) {
      try {
        const value = await withTimeout(fn(this.servers[i]!), this.timeoutMs);
        this.lastUrl = this.urls[i]!;
        return value;
      } catch (e) {
        errors.push(`${this.urls[i]}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    if (again && errors.some((e) => BUSY.test(e))) {
      await new Promise((ok) => setTimeout(ok, BUSY_WAIT_MS));
      return this.call(fn, false);
    }
    throw new KeyholderError('rpc_unavailable', `All RPC endpoints failed. ${errors.join(' | ')}`);
  }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(t);
        reject(e instanceof Error ? e : new Error(String(e)));
      },
    );
  });
}

export interface HorizonAccount {
  thresholds: { low_threshold: number; med_threshold: number; high_threshold: number };
  signers: { key: string; weight: number; type: string }[];
}

/** Returns `null` when the account does not exist (HTTP 404). */
export async function fetchHorizonAccount(
  config: NetworkConfig,
  account: string,
  fetchImpl: typeof fetch = fetch,
): Promise<HorizonAccount | null> {
  const res = await fetchImpl(`${config.horizonUrl}/accounts/${account}`, {
    signal: AbortSignal.timeout(10_000),
    headers: { accept: 'application/json' },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Horizon ${res.status} for ${account}`);
  return (await res.json()) as HorizonAccount;
}
