import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { server } from '../../../tests/helpers/msw/server';
import { render, screen, waitFor } from '../../../tests/helpers/render';
import GuestPlaceSearch from './GuestPlaceSearch';

const STATUS_PATH = '/api/roamry/guest/places/status';
const SEARCH_PATH = '/api/roamry/guest/places/search';
const place = { id: 'way:12', label: 'Petronas Twin Towers', lat: 3.1578, lng: 101.7117 };

beforeEach(() => {
  server.use(http.get(STATUS_PATH, () => HttpResponse.json({ enabled: true })));
});

afterEach(() => vi.restoreAllMocks());

describe('GuestPlaceSearch', () => {
  it('keeps search hidden when the server disables it', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    const probe = vi.fn();
    server.use(
      http.get(STATUS_PATH, () => {
        probe();
        return HttpResponse.json({ enabled: false });
      })
    );
    render(<GuestPlaceSearch language="en" onSelect={vi.fn()} />);

    await waitFor(() => expect(probe).toHaveBeenCalledOnce());
    expect(fetch).toHaveBeenCalledWith(STATUS_PATH, expect.objectContaining({ credentials: 'omit' }));
    expect(screen.queryByRole('search')).not.toBeInTheDocument();
  });

  it('submits only on request, omits credentials, and credits the source for selectable results', async () => {
    const user = userEvent.setup();
    const fetch = vi.spyOn(globalThis, 'fetch');
    const sent = vi.fn();
    const onSelect = vi.fn();
    server.use(
      http.post(SEARCH_PATH, async ({ request }) => {
        sent(await request.json());
        return HttpResponse.json({ places: [place], source: 'openstreetmap' });
      })
    );
    render(<GuestPlaceSearch language="en" onSelect={onSelect} />);

    const input = await screen.findByRole('searchbox', { name: 'Find a place' });
    await user.type(input, 'P');
    expect(screen.getByRole('button', { name: 'Search' })).toBeDisabled();
    await user.type(input, 'etronas ');
    expect(sent).not.toHaveBeenCalled();
    await user.keyboard('{Enter}');

    const result = await screen.findByRole('button', { name: place.label });
    expect(sent).toHaveBeenCalledExactlyOnceWith({ query: 'Petronas', language: 'en' });
    expect(fetch).toHaveBeenCalledWith(SEARCH_PATH, expect.objectContaining({ credentials: 'omit', method: 'POST' }));
    expect(screen.getByRole('link', { name: '© OpenStreetMap contributors' })).toHaveAttribute(
      'href',
      'https://www.openstreetmap.org/copyright'
    );
    await user.click(result);
    expect(onSelect).toHaveBeenCalledWith(place);
  });

  it.each([
    { status: 200, message: 'No places found.' },
    { status: 429, message: 'Place search is busy. Try again shortly.' },
    { status: 503, message: 'Place search is unavailable.' },
  ])('shows the correct status for HTTP $status', async ({ status, message }) => {
    const user = userEvent.setup();
    server.use(http.post(SEARCH_PATH, () => HttpResponse.json({ places: [], source: 'openstreetmap' }, { status })));
    render(<GuestPlaceSearch language="en" onSelect={vi.fn()} />);

    await user.type(await screen.findByRole('searchbox', { name: 'Find a place' }), 'Kuala Lumpur');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it('aborts an in-flight search when the locale changes', async () => {
    const user = userEvent.setup();
    const originalFetch = globalThis.fetch;
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation((resource, options) => {
      if (resource !== SEARCH_PATH) return originalFetch(resource, options);
      return new Promise<Response>((_resolve, reject) => {
        options?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), {
          once: true,
        });
      });
    });
    const onSelect = vi.fn();
    const view = render(<GuestPlaceSearch key="en" language="en" onSelect={onSelect} />);
    await user.type(await screen.findByRole('searchbox', { name: 'Find a place' }), 'Kuala Lumpur');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByText('Searching…')).toBeInTheDocument();

    const signal = fetch.mock.calls.find(([resource]) => resource === SEARCH_PATH)?.[1]?.signal;
    expect(signal?.aborted).toBe(false);
    view.rerender(<GuestPlaceSearch key="ms" language="ms" onSelect={onSelect} />);

    expect(signal?.aborted).toBe(true);
    expect(await screen.findByRole('searchbox', { name: 'Cari tempat' })).toHaveValue('');
  });
});
