import { HealthController } from './health.controller';

describe('HealthController', () => {
  // No TestingModule: the controller has no dependencies, so `new` is enough.
  const controller = new HealthController();

  it('reports ok', () => {
    expect(controller.check().status).toBe('ok');
  });

  it('reports a non-negative numeric uptime', () => {
    const { uptime } = controller.check();

    expect(typeof uptime).toBe('number');
    expect(uptime).toBeGreaterThanOrEqual(0);
  });
});
