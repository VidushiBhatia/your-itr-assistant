import { describe, expect, it } from 'vitest';
import { sha256Bytes, sha256Hex } from '../src/utils/hash.js';

describe('sha256Hex & sha256Bytes', () => {
  it('matches known FIPS 180-4 SHA-256 test vectors', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(sha256Bytes(new Uint8Array([97, 98, 99]))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
  });

  it('produces deterministic 64-character lowercase hex digests for UTF-8 strings', () => {
    const a = sha256Hex('AY 2026–27 ₹12,34,567');
    const b = sha256Hex('AY 2026–27 ₹12,34,567');
    expect(a).toBe(b);
    expect(a).toMatch(/^[a-f0-9]{64}$/);
  });
});
