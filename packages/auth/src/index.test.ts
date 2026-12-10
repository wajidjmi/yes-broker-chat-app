import { describe, expect, it } from 'vitest';
import { createTokenService, InvalidTokenError } from './index';

const SECRET = 'x'.repeat(32);

describe('createTokenService', () => {
  it('sign kiya token verify hota hai', async () => {
    const tokens = createTokenService(SECRET);
    const token = await tokens.sign({ sub: 'user-1', phone: '+919876543210' });
    await expect(tokens.verify(token)).resolves.toEqual({ sub: 'user-1', phone: '+919876543210' });
  });

  it('doosre secret ka token reject karta hai', async () => {
    const token = await createTokenService('y'.repeat(32)).sign({ sub: 'u', phone: 'p' });
    await expect(createTokenService(SECRET).verify(token)).rejects.toBeInstanceOf(
      InvalidTokenError,
    );
  });

  it('expired token reject karta hai', async () => {
    const tokens = createTokenService(SECRET, { expiresIn: '-1s' });
    const token = await tokens.sign({ sub: 'u', phone: 'p' });
    await expect(tokens.verify(token)).rejects.toBeInstanceOf(InvalidTokenError);
  });

  it('kachra token reject karta hai', async () => {
    await expect(createTokenService(SECRET).verify('abc.def.ghi')).rejects.toBeInstanceOf(
      InvalidTokenError,
    );
  });

  it('chhota secret allow nahi', () => {
    expect(() => createTokenService('short')).toThrow(/32/);
  });
});
