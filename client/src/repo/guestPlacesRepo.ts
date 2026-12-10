import {
  guestPlaceSearchRequestSchema,
  guestPlaceSearchResponseSchema,
  guestPlaceStatusSchema,
  type GuestPlace,
  type GuestPlaceLanguage,
} from '@trek/shared';

const BASE_PATH = '/api/roamry/guest/places';

type GuestSearchResult = { status: 'success'; places: GuestPlace[] } | { status: 'invalid' | 'busy' | 'unavailable' };

// The guest surface is intentionally independent of the signed-in HTTP client and offline store.
export const guestPlacesRepo = {
  async enabled(signal: AbortSignal): Promise<boolean> {
    const response = await fetch(`${BASE_PATH}/status`, { credentials: 'omit', signal });
    return response.ok && guestPlaceStatusSchema.parse(await response.json()).enabled;
  },

  async search(query: string, language: GuestPlaceLanguage, signal: AbortSignal): Promise<GuestSearchResult> {
    const body = guestPlaceSearchRequestSchema.safeParse({ query, language });
    if (!body.success) return { status: 'invalid' };
    const response = await fetch(`${BASE_PATH}/search`, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body.data),
      signal,
    });

    if (response.status === 429) return { status: 'busy' };
    if (!response.ok) return { status: 'unavailable' };

    const { places } = guestPlaceSearchResponseSchema.parse(await response.json());
    return { status: 'success', places };
  },
};
