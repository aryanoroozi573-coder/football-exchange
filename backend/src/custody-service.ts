export type CustodyNetwork = 'TRON' | 'ETHEREUM' | 'BSC';

export type WithdrawalPayload = {
  requestId: string;
  amountCents: number;
  address: string;
  network: CustodyNetwork;
};

export interface CustodyProvider {
  sendUsdt(payload: WithdrawalPayload): Promise<{ provider: string; txHash: string }>;
  verifyWebhookSignature(payload: string, signature: string): Promise<boolean>;
}

export class DisabledCustodyProvider implements CustodyProvider {
  async sendUsdt(): Promise<never> {
    throw new Error('CUSTODY_PROVIDER_NOT_CONFIGURED');
  }

  async verifyWebhookSignature(): Promise<boolean> {
    return false;
  }
}

export function custodyFromEnvironment(env: Record<string, string | undefined>): CustodyProvider {
  // A real provider adapter must be selected explicitly after legal and security review.
  if (env.CUSTODY_PROVIDER !== 'configured') return new DisabledCustodyProvider();
  throw new Error('CUSTODY_PROVIDER_ADAPTER_REQUIRED');
}
