import { MIN_SECRET_LENGTH } from '@yes-broker/auth';
import { z } from 'zod';

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().default('0.0.0.0'),
    PORT: z.coerce.number().int().nonnegative().default(4001),
    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, 'postgres:// URL chahiye'),
    /** Ek gateway kitne DB connections khole (Supabase free jaise chhote plans pe kam rakho) */
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).default(10),
    /** API wala hi — browser kin domains se connect kare (comma se); khaali = sab (local) */
    CORS_ORIGINS: z
      .string()
      .optional()
      .transform((v) =>
        v
          ?.split(',')
          .map((o) => o.trim())
          .filter(Boolean),
      ),
    REDIS_URL: z.string().regex(/^rediss?:\/\//, 'redis:// URL chahiye'),
    /** API wala hi secret — tabhi API ka diya token yahan chalega */
    JWT_SECRET: z.string().min(MIN_SECRET_LENGTH),
    /** Offline user ko notification (Expo push). "false" = band */
    PUSH_ENABLED: z
      .enum(['true', 'false'])
      .default('true')
      .transform((v) => v === 'true'),
    /** Sirf tab jab Expo dashboard mein "enhanced push security" on ho */
    EXPO_ACCESS_TOKEN: z.string().optional(),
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

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
