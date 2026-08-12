import { isSwaggerEnabled } from './swagger-enabled';

describe('isSwaggerEnabled', () => {
  describe('without SWAGGER_ENABLED, the environment decides', () => {
    it('is off in production', () => {
      expect(isSwaggerEnabled({ NODE_ENV: 'production' })).toBe(false);
    });

    it('is on outside production', () => {
      expect(isSwaggerEnabled({ NODE_ENV: 'development' })).toBe(true);
      expect(isSwaggerEnabled({})).toBe(true);
    });

    it('treats an empty value as unset', () => {
      expect(
        isSwaggerEnabled({ NODE_ENV: 'production', SWAGGER_ENABLED: '' }),
      ).toBe(false);
      expect(
        isSwaggerEnabled({ NODE_ENV: 'production', SWAGGER_ENABLED: '   ' }),
      ).toBe(false);
    });
  });

  describe('SWAGGER_ENABLED overrides the environment', () => {
    it('turns docs on in production — the investigation path', () => {
      expect(
        isSwaggerEnabled({ NODE_ENV: 'production', SWAGGER_ENABLED: 'true' }),
      ).toBe(true);
      expect(
        isSwaggerEnabled({ NODE_ENV: 'production', SWAGGER_ENABLED: '1' }),
      ).toBe(true);
    });

    it('turns docs off outside production', () => {
      expect(
        isSwaggerEnabled({ NODE_ENV: 'development', SWAGGER_ENABLED: 'false' }),
      ).toBe(false);
      expect(
        isSwaggerEnabled({ NODE_ENV: 'development', SWAGGER_ENABLED: '0' }),
      ).toBe(false);
    });

    it('accepts surrounding whitespace and any casing', () => {
      expect(
        isSwaggerEnabled({ NODE_ENV: 'production', SWAGGER_ENABLED: ' TRUE ' }),
      ).toBe(true);
      expect(
        isSwaggerEnabled({ NODE_ENV: 'production', SWAGGER_ENABLED: 'True' }),
      ).toBe(true);
    });
  });

  describe('fails closed', () => {
    // The risk this guards: a mistyped value must never expose the schema.
    it.each(['banana', 'yes', 'on', 'TRUEE', '2', 'null'])(
      'keeps docs off in production for %p',
      (value) => {
        expect(
          isSwaggerEnabled({
            NODE_ENV: 'production',
            SWAGGER_ENABLED: value,
          }),
        ).toBe(false);
      },
    );

    it('an unrecognised value disables even outside production', () => {
      expect(
        isSwaggerEnabled({ NODE_ENV: 'development', SWAGGER_ENABLED: 'yes' }),
      ).toBe(false);
    });
  });
});
