import { validate } from './env.validation';

describe('validate (environment)', () => {
  describe('accepts', () => {
    it('an empty environment — every variable is optional', () => {
      expect(() => validate({})).not.toThrow();
    });

    it('a numeric PORT, coercing the string to a number', () => {
      const parsed = validate({ PORT: '3999' });

      expect(parsed.PORT).toBe(3999);
      expect(typeof parsed.PORT).toBe('number');
    });

    it('any NODE_ENV value — not constrained to an enum', () => {
      expect(() => validate({ NODE_ENV: 'homolog' })).not.toThrow();
      expect(() => validate({ NODE_ENV: 'staging' })).not.toThrow();
    });

    it('SWAGGER_ENABLED as a raw string — parsing is isSwaggerEnabled policy', () => {
      expect(() => validate({ SWAGGER_ENABLED: 'banana' })).not.toThrow();
    });
  });

  describe('rejects, aborting startup', () => {
    it('a non-numeric PORT', () => {
      expect(() => validate({ PORT: 'abc' })).toThrow(/PORT/);
    });

    it('a port above the valid range', () => {
      expect(() => validate({ PORT: '70000' })).toThrow(/PORT/);
    });

    it('a port below the valid range', () => {
      expect(() => validate({ PORT: '0' })).toThrow(/PORT/);
    });

    it('a fractional port', () => {
      expect(() => validate({ PORT: '3000.5' })).toThrow(/PORT/);
    });

    it('names the offending variable in the message', () => {
      expect(() => validate({ PORT: 'abc' })).toThrow(
        /Invalid environment configuration/,
      );
    });
  });
});
