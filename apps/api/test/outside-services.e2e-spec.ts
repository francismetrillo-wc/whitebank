import {
  type OutsideServices,
  startOutsideServices,
} from './support/outside-services';

/**
 * The test support of edition 2.0 itself: the helper that starts the three
 * simulated outside services as processes of their own, as Docker Compose
 * does, and stops them. Every test of edition 2.0 that runs against the
 * real services stands on it.
 *
 * Task 1.6 of openspec/changes/archive/2026-11-29-add-borrower-journey/tasks.md.
 */
describe('The helper that starts the outside services (real processes)', () => {
  let outside: OutsideServices | null = null;

  afterAll(async () => {
    await outside?.stop();
  });

  it('starts the three, each on an address of its own, and each answers its health', async () => {
    outside = await startOutsideServices();
    const services = [
      [outside.customerProfile, 'customer profile service'],
      [outside.fraudCheck, 'fraud check'],
      [outside.eSignature, 'e-signature service'],
    ] as const;

    expect(new Set(services.map(([service]) => service.url)).size).toBe(3);
    for (const [service, name] of services) {
      expect(service.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
      expect(await service.get('/health')).toMatchObject({
        status: 'ok',
        service: name,
      });
    }
    expect(outside.env).toEqual({
      CUSTOMER_PROFILE_URL: outside.customerProfile.url,
      FRAUD_CHECK_URL: outside.fraudCheck.url,
      ESIGNATURE_URL: outside.eSignature.url,
    });
  });

  it('sets a failure through a service’s own control, and sets every one back together', async () => {
    const services = outside!;
    await services.eSignature.setNextCall('OUTAGE');
    expect(await services.eSignature.get('/control')).toMatchObject({
      nextCall: 'OUTAGE',
    });

    await services.answerNormally();

    for (const service of [
      services.customerProfile,
      services.fraudCheck,
      services.eSignature,
    ]) {
      expect(await service.get('/control')).toMatchObject({ nextCall: 'OK' });
    }
  });

  it('stops them: nothing listens where they were', async () => {
    const services = outside!;
    const addresses = [
      services.customerProfile.url,
      services.fraudCheck.url,
      services.eSignature.url,
    ];

    await services.stop();
    outside = null;

    for (const address of addresses) {
      await expect(fetch(`${address}/health`)).rejects.toThrow();
    }
  });
});
