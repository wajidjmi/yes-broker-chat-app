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
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
