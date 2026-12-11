import { Logger } from '@nestjs/common';

export const CALL_PROVIDER = Symbol('CALL_PROVIDER');

/**
 * Masked call: provider pehle caller ko call karta hai, uthate hi poster se jod deta hai.
 * Dono ko provider ka number dikhta hai, ek doosre ka nahi. Exotel / Knowlarity — sirf naya class.
 */
export interface CallProvider {
  /** true = asli call lagti hai; false = local dev (kuch nahi hota) */
  readonly live: boolean;
  connect(input: {
    from: string;
    to: string;
    ref: string;
  }): Promise<{ providerCallId: string | null }>;
}

/** Local: koi call nahi, sirf log (number log mein bhi aadha chhupa) */
export class DevCallProvider implements CallProvider {
  readonly live = false;
  private readonly logger = new Logger('DevCall');

  async connect({ from, to, ref }: { from: string; to: string; ref: string }) {
    const mask = (p: string) => `${p.slice(0, 5)}*****${p.slice(-2)}`;
    this.logger.log(`Would connect ${mask(from)} → ${mask(to)} (${ref})`);
    return { providerCallId: null };
  }
}
