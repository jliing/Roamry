import userEvent from '@testing-library/user-event';
import type { GuestPlace } from '@trek/shared';
import { useEffect, type ReactNode, type RefCallback } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, render, screen, waitFor } from '../../tests/helpers/render';
import { OFM_DARK, OFM_POSITRON } from '../constants/mapDefaults';
import { GeoOnceError, getCurrentPositionOnce } from '../hooks/useGeolocation';
import PublicExplorePage from './PublicExplorePage';

const { setView, zoomIn, zoomOut, mapMount } = vi.hoisted(() => ({
  setView: vi.fn(),
  zoomIn: vi.fn(),
  zoomOut: vi.fn(),
  mapMount: { deferred: false, attach: () => {} },
}));
const camera = { setView, zoomIn, zoomOut };
const place: GuestPlace = { id: 'way:12', label: 'Petronas Twin Towers', lat: 3.1578, lng: 101.7117 };

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children, ref }: { children: ReactNode; ref: RefCallback<typeof camera> }) => {
    useEffect(() => {
      mapMount.attach = () => ref(camera);
      if (!mapMount.deferred) mapMount.attach();
      return () => {
        mapMount.attach = () => {};
      };
    }, [ref]);
    return <div>{children}</div>;
  },
  CircleMarker: ({ pathOptions }: { pathOptions: { className: string } }) => (
    <span data-testid={pathOptions.className} />
  ),
}));
vi.mock('./publicExplore/GuestPlaceSearch', () => ({
  default: ({ onSelect }: { onSelect: (place: GuestPlace) => void }) => (
    <button type="button" onClick={() => onSelect(place)}>
      {place.label}
    </button>
  ),
}));
vi.mock('../components/Map/ContainerResizeWatcher', () => ({ default: () => null }));
vi.mock('../components/Map/VectorBasemap', () => ({
  VectorBasemap: ({ style }: { style: string }) => <output data-testid="basemap-style">{style}</output>,
}));
vi.mock('../hooks/useGeolocation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../hooks/useGeolocation')>()),
  getCurrentPositionOnce: vi.fn(),
}));

beforeEach(() => {
  mapMount.deferred = false;
  vi.clearAllMocks();
  vi.mocked(getCurrentPositionOnce).mockReset();
});

describe('public world map', () => {
  it('localizes the public route and applies the dark basemap on request', async () => {
    const user = userEvent.setup();
    render(<PublicExplorePage />, { initialEntries: ['/public/explore?lang=ms'] });

    expect(screen.getByRole('heading', { name: 'Terokai dunia' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Log masuk' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Kod sumber' })).toHaveAttribute(
      'href',
      'https://github.com/jliing/Roamry'
    );
    expect(screen.getByTestId('basemap-style')).toHaveTextContent(OFM_POSITRON);

    await user.selectOptions(screen.getByRole('combobox', { name: 'Bahasa' }), 'zh');
    expect(screen.getByRole('heading', { name: '探索世界' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '切换至深色模式' }));
    expect(screen.getByTestId('basemap-style')).toHaveTextContent(OFM_DARK);
    await user.click(screen.getByRole('button', { name: '放大' }));
    await user.click(screen.getByRole('button', { name: '缩小' }));
    expect(zoomIn).toHaveBeenCalledOnce();
    expect(zoomOut).toHaveBeenCalledOnce();
  });

  it('only locates a visitor after a click and pans to the browser fix', async () => {
    const user = userEvent.setup();
    vi.mocked(getCurrentPositionOnce).mockResolvedValue({
      lat: 3.14,
      lng: 101.68,
      accuracy: 10,
      heading: null,
      speed: null,
      timestamp: 1,
    });
    render(<PublicExplorePage />, { initialEntries: ['/public/explore?lang=en'] });

    expect(getCurrentPositionOnce).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Use my location' }));
    await waitFor(() => expect(setView).toHaveBeenCalledWith([3.14, 101.68], 14, { animate: false }));
    expect(screen.getByText('Your location is marked on the map.')).toBeInTheDocument();
  });

  it('keeps the map visible when permission is denied', async () => {
    const user = userEvent.setup();
    vi.mocked(getCurrentPositionOnce).mockRejectedValue(new GeoOnceError('permission-denied'));
    render(<PublicExplorePage />, { initialEntries: ['/public/explore?lang=en'] });

    await user.click(screen.getByRole('button', { name: 'Use my location' }));
    expect(await screen.findByText('Allow location access in your browser to center the map.')).toBeInTheDocument();
    expect(setView).not.toHaveBeenCalled();
    expect(screen.getByRole('region', { name: 'World map' })).toBeInTheDocument();
  });

  it('centers the chosen place after an initially deferred map mounts', async () => {
    const user = userEvent.setup();
    mapMount.deferred = true;
    render(<PublicExplorePage />);

    await user.click(screen.getByRole('button', { name: place.label }));
    expect(screen.getByTestId('public-explore__place-marker')).toBeInTheDocument();
    expect(setView).not.toHaveBeenCalled();

    act(() => mapMount.attach());
    expect(setView).toHaveBeenCalledWith([place.lat, place.lng], 14, { animate: false });
  });
});
