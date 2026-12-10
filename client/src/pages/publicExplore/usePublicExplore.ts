import type { GuestPlace } from '@trek/shared';
import type { Map } from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';

import {
  GeoOnceError,
  getCurrentPositionOnce,
  type GeoOnceErrorCode,
  type GeoPosition,
} from '../../hooks/useGeolocation';
import { useTranslation } from '../../i18n';
import { isPhoneViewport } from '../../mobile/useIsPhone';
import { EXPLORE_COPY, getExploreLanguage } from './exploreCopy';

const DARK_QUERY = '(prefers-color-scheme: dark)';

export function usePublicExplore() {
  const { language } = useTranslation();
  const [initialZoom] = useState(() => (isPhoneViewport() ? 1 : 2));
  const [params, setParams] = useSearchParams();
  const selectedLanguage = getExploreLanguage(language, params.get('lang'));
  const copy = EXPLORE_COPY[selectedLanguage];
  const [theme, setTheme] = useState<'light' | 'dark' | null>(null);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia(DARK_QUERY).matches);
  const dark = theme ? theme === 'dark' : systemDark;
  const [map, setMap] = useState<Map | null>(null);
  const [position, setPosition] = useState<GeoPosition | null>(null);
  const [selectedPlace, setSelectedPlace] = useState<GuestPlace | null>(null);
  const [cameraTarget, setCameraTarget] = useState<[number, number] | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<GeoOnceErrorCode | null>(null);
  const mounted = useRef(false);
  const cameraRequest = useRef(0);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    const preference = window.matchMedia(DARK_QUERY);
    const update = () => setSystemDark(preference.matches);
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${copy.title} · Roamry`;
    return () => {
      document.title = previousTitle;
    };
  }, [copy.title]);

  useEffect(() => {
    if (map && cameraTarget) map.setView(cameraTarget, 14, { animate: false });
  }, [map, cameraTarget]);

  function selectPlace(place: GuestPlace) {
    cameraRequest.current++;
    setSelectedPlace(place);
    setCameraTarget([place.lat, place.lng]);
  }

  async function locate() {
    const request = ++cameraRequest.current;
    setLocating(true);
    setLocationError(null);
    try {
      const fix = await getCurrentPositionOnce();
      if (mounted.current) {
        setPosition(fix);
        if (request === cameraRequest.current) setCameraTarget([fix.lat, fix.lng]);
      }
    } catch (error) {
      if (mounted.current) setLocationError(error instanceof GeoOnceError ? error.code : 'unavailable');
    } finally {
      if (mounted.current) setLocating(false);
    }
  }

  function changeLanguage(language: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set('lang', language);
        return next;
      },
      { replace: true }
    );
  }

  return {
    copy,
    dark,
    selectedLanguage,
    initialZoom,
    map,
    setMap,
    position,
    selectedPlace,
    selectPlace,
    locating,
    locationError,
    locate,
    changeLanguage,
    toggleTheme: () => setTheme(dark ? 'light' : 'dark'),
  };
}
