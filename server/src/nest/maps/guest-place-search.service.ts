import { readEnv } from '../../app-config';
import { capResponse } from '../../utils/ssrfGuard';
import { DomainError } from '../common/domain-error';
import { nominatimFetch } from '../geo/nominatim.client';
import { Injectable } from '@nestjs/common';
import {
  GUEST_PLACE_RESULT_MAX,
  guestPlaceSchema,
  type GuestPlace,
  type GuestPlaceSearchRequest,
  type GuestPlaceSearchResponse,
} from '@trek/shared';

import { createHash } from 'node:crypto';
import { z } from 'zod';

const PROVIDER_TIMEOUT_MS = 3500;
const PROVIDER_MAX_BODY = 64_000;
const CACHE_TTL_MS = 2 * 60_000;
const CACHE_MAX = 128;
const SEARCH_INTERVAL_MS = 1100;

const coordinate = z
  .string()
  .trim()
  .regex(/^-?\d+(?:\.\d+)?$/)
  .transform(Number);
const providerPlaceSchema = z.object({
  osm_type: z.enum(['node', 'way', 'relation']),
  osm_id: z.union([z.string().regex(/^[1-9][0-9]*$/), z.int().positive()]),
  display_name: z.string(),
  lat: coordinate,
  lon: coordinate,
});
const providerAnswerSchema = z.array(providerPlaceSchema).max(GUEST_PLACE_RESULT_MAX);

function guestNominatimUrl(): URL | null {
  const { guestPlaceSearch, nominatimOwn, nominatimUrl } = readEnv().integrations;
  if (!guestPlaceSearch || !nominatimOwn) return null;

  const url = URL.parse(nominatimUrl);
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password || /[?#]/.test(url.href)) {
    return null;
  }
  const host = url.hostname.replace(/\.+$/, '');
  if (host === 'nominatim.openstreetmap.org' || host.endsWith('.nominatim.openstreetmap.org')) return null;
  return url;
}

@Injectable()
export class GuestPlaceSearchService {
  private readonly cache = new Map<string, { expires: number; result: GuestPlaceSearchResponse }>();
  private busy = false;
  private lastSearch = 0;

  enabled(): boolean {
    return guestNominatimUrl() !== null;
  }

  async search({ query, language }: GuestPlaceSearchRequest): Promise<GuestPlaceSearchResponse> {
    const provider = guestNominatimUrl();
    if (!provider) throw new DomainError(503, 'Guest place search is unavailable');

    const key = createHash('sha256')
      .update(JSON.stringify([provider.href, language, query]))
      .digest('hex');
    const now = Date.now();
    const cached = this.cache.get(key);
    if (cached && cached.expires > now) return cached.result;
    if (cached) this.cache.delete(key);

    // A single active guest request keeps the shared geocoder queue bounded.
    if (this.busy || now - this.lastSearch < SEARCH_INTERVAL_MS) {
      throw new DomainError(429, 'Guest place search is busy');
    }

    this.busy = true;
    this.lastSearch = now;
    try {
      const params = new URLSearchParams({
        q: query,
        format: 'jsonv2',
        limit: String(GUEST_PLACE_RESULT_MAX),
        'accept-language': language,
      });
      const response = await nominatimFetch('search', params, {
        lane: 'background',
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
        redirect: 'error',
        baseUrl: provider,
      });
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error('Provider unavailable');
      }
      const raw = providerAnswerSchema.parse(await capResponse(response, PROVIDER_MAX_BODY).json());
      const places = new Map<string, GuestPlace>();
      for (const place of raw) {
        const parsed = guestPlaceSchema.parse({
          id: `${place.osm_type}:${place.osm_id}`,
          label: place.display_name,
          lat: place.lat,
          lng: place.lon,
        });
        if (!places.has(parsed.id)) places.set(parsed.id, parsed);
      }
      const result: GuestPlaceSearchResponse = { places: [...places.values()], source: 'openstreetmap' };
      this.cache.set(key, { result, expires: Date.now() + CACHE_TTL_MS });
      const oldest = this.cache.keys().next().value;
      if (this.cache.size > CACHE_MAX && oldest !== undefined) this.cache.delete(oldest);
      return result;
    } catch {
      throw new DomainError(503, 'Guest place search is unavailable');
    } finally {
      this.busy = false;
    }
  }
}
