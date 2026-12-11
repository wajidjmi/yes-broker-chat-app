import { MIN_SECRET_LENGTH } from '@yes-broker/auth';
import { z } from 'zod';

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    /** 0.0.0.0 = same Wi-Fi wala phone bhi API tak pahunch sake */
    HOST: z.string().default('0.0.0.0'),
    PORT: z.coerce.number().int().nonnegative().default(4000),
    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, 'postgres:// URL chahiye'),
    JWT_SECRET: z.string().min(MIN_SECRET_LENGTH),
    /** dev = SMS nahi jaata, OTP hamesha 123456. Production mein MSG91 aayega. */
    OTP_PROVIDER: z.enum(['dev']).default('dev'),
    /** Masked calls: dev = koi call nahi lagti. Production mein Exotel / Knowlarity aayega. */
    CALL_PROVIDER: z.enum(['dev']).default('dev'),
    /** Local photo storage (baad mein S3). Relative path = jahan se API chal rahi hai wahan se. */
    UPLOAD_DIR: z.string().min(1).default('uploads'),
  })
  .refine((env) => !(env.NODE_ENV === 'production' && env.OTP_PROVIDER === 'dev'), {
    message: 'The dev OTP provider is not allowed in production',
    path: ['OTP_PROVIDER'],
  })
  .refine((env) => !(env.NODE_ENV === 'production' && env.CALL_PROVIDER === 'dev'), {
    message: 'The dev call provider is not allowed in production',
    path: ['CALL_PROVIDER'],
  });

export type Env = z.infer<typeof envSchema>;

/** Galat config pe app start hi nahi hoga — production mein aadhi-chalti app se behtar */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
