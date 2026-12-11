import { Public } from '../auth-core/public.decorator';
import { DomainError } from '../common/domain-error';
import { RateLimitService } from '../common/rate-limit.service';
import { ResponseContract } from '../common/response-contract';
import { GuestPlaceSearchService } from './guest-place-search.service';
import { Body, Controller, Get, Header, HttpCode, Post, Req } from '@nestjs/common';
import {
  guestPlaceSearchRequestSchema,
  guestPlaceSearchResponseSchema,
  guestPlaceStatusSchema,
  type GuestPlaceSearchResponse,
} from '@trek/shared';

import type { Request } from 'express';
import { createZodDto } from 'nestjs-zod';

export class GuestPlaceSearchDto extends createZodDto(guestPlaceSearchRequestSchema) {}

@Controller('api/roamry/guest/places')
export class GuestPlaceSearchController {
  constructor(
    private readonly places: GuestPlaceSearchService,
    private readonly rateLimit: RateLimitService,
  ) {}

  @Public('Guests can check if this operator has enabled place search')
  @Get('status')
  @Header('Cache-Control', 'no-store')
  @ResponseContract(guestPlaceStatusSchema)
  status(): { enabled: boolean } {
    return { enabled: this.places.enabled() };
  }

  @Public('Opt-in guest search accesses an operator-configured OpenStreetMap geocoder')
  @Post('search')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ResponseContract(guestPlaceSearchResponseSchema)
  async search(@Req() req: Request, @Body() body: GuestPlaceSearchDto): Promise<GuestPlaceSearchResponse> {
    if (!this.places.enabled()) throw new DomainError(503, 'Guest place search is unavailable');
    if (!(await this.rateLimit.check('roamry-guest-places', req.ip || 'unknown', 12, 60_000, Date.now()))) {
      throw new DomainError(429, 'Too many requests');
    }

    return this.places.search(body);
  }
}
