import { GlobalAuthGuard } from '../../src/nest/auth-core/global-auth.guard';
import { RateLimitModule } from '../../src/nest/common/rate-limit.module';
import { TrekExceptionFilter } from '../../src/nest/common/trek-exception.filter';
import { validateBodyContracts } from '../../src/nest/common/validate-body-contracts';
import { PUBLIC_ROUTE_ALLOW_LIST, validateRouteGuards } from '../../src/nest/common/validate-route-guards';
import { ZodValidationPipe } from '../../src/nest/common/zod-validation.pipe';
import { nominatimFetch } from '../../src/nest/geo/nominatim.client';
import { GuestPlaceSearchController } from '../../src/nest/maps/guest-place-search.controller';
import { GuestPlaceSearchService } from '../../src/nest/maps/guest-place-search.service';
import { EntityManager } from '@mikro-orm/core';
import { Controller, Get, type INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';

import type { Server } from 'node:http';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/nest/geo/nominatim.client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/nest/geo/nominatim.client')>()),
  nominatimFetch: vi.fn(),
}));

@Controller('api/private-test')
class PrivateTestController {
  @Get()
  status() {
    return {};
  }
}

const route = '/api/roamry/guest/places';
const query = { query: 'Kuala Lumpur', language: 'ms' };
const providerBase = 'https://geocoder.example.test/nominatim';
const place = {
  osm_type: 'relation',
  osm_id: 123,
  display_name: 'Kuala Lumpur, Malaysia',
  lat: '3.14',
  lon: '101.69',
};

function enableProvider(url = providerBase): void {
  vi.stubEnv('ROAMRY_GUEST_PLACE_SEARCH', 'true');
  vi.stubEnv('NOMINATIM_URL', url);
}

describe('Roamry guest place search', () => {
  let app: INestApplication;
  let server: Server;

  beforeEach(async () => {
    vi.mocked(nominatimFetch).mockReset();
    vi.stubEnv('ROAMRY_GUEST_PLACE_SEARCH', '');
    vi.stubEnv('NOMINATIM_URL', '');
    const module = await Test.createTestingModule({
      imports: [RateLimitModule],
      controllers: [GuestPlaceSearchController, PrivateTestController],
      providers: [
        GuestPlaceSearchService,
        { provide: EntityManager, useValue: {} },
        { provide: APP_GUARD, useClass: GlobalAuthGuard },
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ZodValidationPipe());
    app.useGlobalFilters(new TrekExceptionFilter());
    await app.init();
    validateBodyContracts(app, []);
    validateRouteGuards(
      app,
      PUBLIC_ROUTE_ALLOW_LIST.filter((id) => id.startsWith('GuestPlaceSearchController.')),
      [],
    );
    server = app.getHttpServer();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await app?.close();
  });

  it('is off by default even with a signed-in geocoder configured', async () => {
    vi.stubEnv('NOMINATIM_URL', providerBase);
    await request(server).get(`${route}/status`).expect('Cache-Control', 'no-store').expect(200, { enabled: false });
    await request(server).post(`${route}/search`).send(query).expect(503);
    expect(nominatimFetch).not.toHaveBeenCalled();
  });

  it.each([
    'https://nominatim.openstreetmap.org.',
    'https://nominatim.openstreetmap.org',
    'https://geocoder.example.test/nominatim?key=example',
  ])('does not use an ineligible geocoder base (%s)', async (url) => {
    enableProvider(url);
    await request(server).get(`${route}/status`).expect(200, { enabled: false });
    await request(server).post(`${route}/search`).send(query).expect(503);
    expect(nominatimFetch).not.toHaveBeenCalled();
  });

  it('returns validated OSM IDs, deduplicates and caches, and preserves default-deny', async () => {
    enableProvider();
    vi.mocked(nominatimFetch).mockResolvedValueOnce(new Response(JSON.stringify([place, place])));
    await request(server).get(`${route}/status`).expect(200, { enabled: true });
    const expected = {
      places: [{ id: 'relation:123', label: place.display_name, lat: 3.14, lng: 101.69 }],
      source: 'openstreetmap',
    };
    await request(server).post(`${route}/search`).send(query).expect('Cache-Control', 'no-store').expect(200, expected);
    await request(server).post(`${route}/search`).send(query).expect(200, expected);
    await request(server).get('/api/private-test').expect(401);
    expect(nominatimFetch).toHaveBeenCalledTimes(1);
    const [path, params, opts] = vi.mocked(nominatimFetch).mock.calls[0] ?? [];
    expect(path).toBe('search');
    expect(params && Object.fromEntries(params)).toEqual({
      q: 'Kuala Lumpur',
      format: 'jsonv2',
      limit: '6',
      'accept-language': 'ms',
    });
    expect(opts).toMatchObject({ lane: 'background', redirect: 'error', baseUrl: new URL(providerBase) });
    expect(opts?.signal).toBeInstanceOf(AbortSignal);
  });

  it('rejects overlong and extraneous input before calling the geocoder', async () => {
    enableProvider();
    await request(server)
      .post(`${route}/search`)
      .send({ ...query, query: 'x'.repeat(101) })
      .expect(400);
    await request(server)
      .post(`${route}/search`)
      .send({ ...query, lat: 23 })
      .expect(400);
    expect(nominatimFetch).not.toHaveBeenCalled();
  });

  it('distinguishes a successful empty answer and paces distinct lookups', async () => {
    enableProvider();
    vi.spyOn(Date, 'now').mockReturnValue(100_000);
    vi.mocked(nominatimFetch).mockResolvedValueOnce(new Response('[]'));
    await request(server).post(`${route}/search`).send(query).expect(200, { places: [], source: 'openstreetmap' });
    await request(server)
      .post(`${route}/search`)
      .send({ ...query, query: 'Penang' })
      .expect(429);
    expect(nominatimFetch).toHaveBeenCalledTimes(1);
  });

  it.each<[string, () => Response]>([
    ['malformed coordinates', () => new Response(JSON.stringify([{ ...place, lat: '200' }]))],
    ['an oversized body', () => new Response(' '.repeat(64_001))],
    ['a provider error', () => new Response('', { status: 502 })],
  ])('reports %s as unavailable', async (_, response) => {
    enableProvider();
    vi.mocked(nominatimFetch).mockResolvedValueOnce(response());
    await request(server).post(`${route}/search`).send(query).expect(503);
  });

  it('limits repeated requests from one address, including cache hits', async () => {
    enableProvider();
    vi.mocked(nominatimFetch).mockResolvedValueOnce(new Response('[]'));
    await request(server).post(`${route}/search`).send(query).expect(200);
    await Promise.all(
      Array.from({ length: 11 }, () => request(server).post(`${route}/search`).send(query).expect(200)),
    );
    await request(server).post(`${route}/search`).send(query).expect(429);
    expect(nominatimFetch).toHaveBeenCalledTimes(1);
  });
});
