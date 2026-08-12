// CAMADA: infrastructure

import { Test } from '@nestjs/testing';
import { CLOCK, Clock } from './application/ports/clock.port';
import {
  ID_GENERATOR,
  IdGenerator,
} from './application/ports/id-generator.port';
import { SharedModule } from './shared.module';

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('SharedModule', () => {
  // The point of this suite: before it existed, CLOCK and ID_GENERATOR were
  // tokens nothing provided, and the failure only showed up at runtime in the
  // first use case that injected one.
  async function resolve() {
    const moduleRef = await Test.createTestingModule({
      imports: [SharedModule],
    }).compile();

    return {
      clock: moduleRef.get<Clock>(CLOCK),
      ids: moduleRef.get<IdGenerator>(ID_GENERATOR),
    };
  }

  it('resolves CLOCK to something that answers now()', async () => {
    const { clock } = await resolve();

    const before = Date.now();
    const now = clock.now();
    const after = Date.now();

    expect(now).toBeInstanceOf(Date);
    expect(now.getTime()).toBeGreaterThanOrEqual(before);
    expect(now.getTime()).toBeLessThanOrEqual(after);
  });

  it('resolves ID_GENERATOR to something that answers generate()', async () => {
    const { ids } = await resolve();

    expect(ids.generate()).toMatch(UUID_V4);
  });

  it('generates a distinct id every call', async () => {
    const { ids } = await resolve();

    const generated = new Set(
      Array.from({ length: 1000 }, () => ids.generate()),
    );

    expect(generated.size).toBe(1000);
  });
});
