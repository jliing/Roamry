import { z } from 'zod';

export const GUEST_PLACE_QUERY_MAX = 100;
export const GUEST_PLACE_RESULT_MAX = 6;
const guestPlaceLanguageSchema = z.enum(['en', 'zh', 'ms']);

export const guestPlaceSearchRequestSchema = z.strictObject({
  query: z
    .string()
    .trim()
    .min(2)
    .max(GUEST_PLACE_QUERY_MAX)
    .refine((query) => !/[\p{Cc}]/u.test(query), 'Control characters are not allowed'),
  language: guestPlaceLanguageSchema,
});

export const guestPlaceSchema = z.object({
  id: z.string().regex(/^(node|way|relation):[1-9][0-9]*$/),
  label: z.string().trim().min(1).max(400),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const guestPlaceSearchResponseSchema = z.object({
  places: z.array(guestPlaceSchema).max(GUEST_PLACE_RESULT_MAX),
  source: z.literal('openstreetmap'),
});

export const guestPlaceStatusSchema = z.object({ enabled: z.boolean() });

export type GuestPlace = z.infer<typeof guestPlaceSchema>;
export type GuestPlaceLanguage = z.infer<typeof guestPlaceLanguageSchema>;
export type GuestPlaceSearchRequest = z.infer<typeof guestPlaceSearchRequestSchema>;
export type GuestPlaceSearchResponse = z.infer<typeof guestPlaceSearchResponseSchema>;
