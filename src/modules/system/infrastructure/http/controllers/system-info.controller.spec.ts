import { API_VERSION } from '../../../../../shared/infrastructure/http/api-version';
import { SystemInfoController } from './system-info.controller';

describe('SystemInfoController', () => {
  // No TestingModule: the controller has no dependencies, so `new` is enough.
  const controller = new SystemInfoController();

  it('advertises the same API version the router uses', () => {
    expect(controller.info().version).toBe(API_VERSION);
  });

  it('reports ok', () => {
    expect(controller.info().health).toBe('ok');
  });

  it('reports a semver appVersion', () => {
    expect(controller.info().appVersion).toMatch(/^\d+\.\d+\.\d+/);
  });

  it('reports a non-negative numeric uptime', () => {
    const { uptime } = controller.info();

    expect(typeof uptime).toBe('number');
    expect(uptime).toBeGreaterThanOrEqual(0);
  });
});
