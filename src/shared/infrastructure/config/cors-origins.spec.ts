// CAMADA: infrastructure

import { parseCorsOrigins } from './cors-origins';

describe('parseCorsOrigins', () => {
  it('returns an empty list when the variable is absent', () => {
    expect(parseCorsOrigins({})).toEqual([]);
  });

  it.each(['', '   ', ',', ' , , '])(
    'returns an empty list for %p, so CORS stays disabled',
    (value) => {
      expect(parseCorsOrigins({ CORS_ORIGINS: value })).toEqual([]);
    },
  );

  it('splits a comma-separated list', () => {
    expect(
      parseCorsOrigins({
        CORS_ORIGINS: 'https://a.example.com,https://b.example.com',
      }),
    ).toEqual(['https://a.example.com', 'https://b.example.com']);
  });

  it('trims surrounding whitespace and drops empty entries', () => {
    expect(
      parseCorsOrigins({
        CORS_ORIGINS: ' https://a.example.com , , https://b.example.com ',
      }),
    ).toEqual(['https://a.example.com', 'https://b.example.com']);
  });

  it('keeps the wildcard as an ordinary entry for the caller to resolve', () => {
    expect(parseCorsOrigins({ CORS_ORIGINS: '*' })).toEqual(['*']);
  });
});
