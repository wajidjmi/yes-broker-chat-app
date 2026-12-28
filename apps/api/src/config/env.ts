import { MIN_SECRET_LENGTH } from '@yes-broker/auth';
import { z } from 'zod';

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    /** 0.0.0.0 = same Wi-Fi wala phone bhi API tak pahunch sake */
    HOST: z.string().default('0.0.0.0'),
    PORT: z.coerce.number().int().nonnegative().default(4000),
    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, 'postgres:// URL chahiye'),
    /** Ek API server kitne DB connections khole (Supabase free jaise chhote plans pe kam rakho) */
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).default(10),
    /** Rate limit ki ginti sab API servers mein ek — production mein zaroori. Na ho to memory (sirf local). */
    REDIS_URL: z
      .string()
      .regex(/^rediss?:\/\//, 'redis:// URL chahiye')
      .optional(),
    /**
     * Browser (Expo web / website) kin domains se API bula sakta hai, comma se: "https://app.yesbroker.in,https://yesbroker.in".
     * Khaali = sab allowed (sirf local). Phone app pe CORS lagta hi nahi.
     */
    CORS_ORIGINS: z
      .string()
      .optional()
      .transform((v) =>
        v
          ?.split(',')
          .map((o) => o.trim())
          .filter(Boolean),
      ),
    /** Load balancer ke peeche: kitne proxy hops pe bharosa (asli IP X-Forwarded-For se). 0 = seedha internet */
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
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
  })
  .refine((env) => !(env.NODE_ENV === 'production' && !env.REDIS_URL), {
    message: 'REDIS_URL is required in production (shared rate limits)',
    path: ['REDIS_URL'],
  })
  .refine((env) => !(env.NODE_ENV === 'production' && !env.CORS_ORIGINS?.length), {
    message: 'CORS_ORIGINS is required in production',
    path: ['CORS_ORIGINS'],
  })
  .refine((env) => !(env.NODE_ENV === 'production' && env.JWT_SECRET.includes('change-me')), {
    message: 'Use a real JWT_SECRET in production (not the example one)',
    path: ['JWT_SECRET'],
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
