import { Logger } from '@nestjs/common';

export const OTP_PROVIDER = Symbol('OTP_PROVIDER');

/** SMS provider badalna ho (MSG91, Twilio) to sirf naya class banao — baaki code same rahega */
export interface OtpProvider {
  send(phone: string): Promise<void>;
  verify(phone: string, code: string): Promise<boolean>;
}

export const DEV_OTP = '123456';

/** Local development: koi SMS nahi, OTP hamesha 123456 */
export class DevOtpProvider implements OtpProvider {
  private readonly logger = new Logger('DevOtp');

  async send(phone: string) {
    this.logger.log(`OTP for ${phone}: ${DEV_OTP}`);
  }

  async verify(_phone: string, code: string) {
    return code === DEV_OTP;
  }
}
