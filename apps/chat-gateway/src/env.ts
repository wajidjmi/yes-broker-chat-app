import { MIN_SECRET_LENGTH } from '@yes-broker/auth';
import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().nonnegative().default(4001),
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, 'postgres:// URL chahiye'),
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
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
