import { GUEST_PLACE_QUERY_MAX, type GuestPlace, type GuestPlaceLanguage } from '@trek/shared';
import { MapPin } from 'lucide-react';
import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react';

import { guestPlacesRepo } from '../../repo/guestPlacesRepo';
import { EXPLORE_COPY } from './exploreCopy';

type SearchState =
  | { status: 'idle' | 'loading' | 'invalid' | 'busy' | 'unavailable' | 'empty' }
  | { status: 'found'; places: GuestPlace[] };

interface GuestPlaceSearchProps {
  language: GuestPlaceLanguage;
  selectedId?: string;
  onSelect: (place: GuestPlace) => void;
}

export default function GuestPlaceSearch({ language, selectedId, onSelect }: GuestPlaceSearchProps) {
  const inputId = useId();
  const [enabled, setEnabled] = useState(false);
  const [query, setQuery] = useState('');
  const [state, setState] = useState<SearchState>({ status: 'idle' });
  const activeSearch = useRef<AbortController | null>(null);
  const copy = EXPLORE_COPY[language].search;
  const trimmedQuery = query.trim();

  useEffect(() => {
    const request = new AbortController();
    void guestPlacesRepo.enabled(request.signal).then(
      (available) => {
        if (!request.signal.aborted) setEnabled(available);
      },
      () => {
        if (!request.signal.aborted) setEnabled(false);
      }
    );

    return () => {
      request.abort();
      activeSearch.current?.abort();
      activeSearch.current = null;
    };
  }, []);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (activeSearch.current || trimmedQuery.length < 2) return;

    const request = new AbortController();
    activeSearch.current = request;
    setState({ status: 'loading' });

    try {
      const result = await guestPlacesRepo.search(trimmedQuery, language, request.signal);
      if (request.signal.aborted) return;
      if (result.status !== 'success') setState({ status: result.status });
      else setState(result.places.length ? { status: 'found', places: result.places } : { status: 'empty' });
    } catch {
      if (!request.signal.aborted) setState({ status: 'unavailable' });
    } finally {
      if (activeSearch.current === request) activeSearch.current = null;
    }
  }

  if (!enabled) return null;

  return (
    <form
      className="public-explore__search"
      role="search"
      aria-label={copy.label}
      onSubmit={(event) => void submit(event)}
    >
      <label htmlFor={inputId}>{copy.label}</label>
      <div className="public-explore__search-controls">
        <input
          id={inputId}
          type="search"
          name="query"
          autoComplete="off"
          enterKeyHint="search"
          aria-describedby={`${inputId}-privacy`}
          minLength={2}
          maxLength={GUEST_PLACE_QUERY_MAX}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button type="submit" disabled={state.status === 'loading' || trimmedQuery.length < 2}>
          {copy.submit}
        </button>
      </div>
      <p className="public-explore__privacy" id={`${inputId}-privacy`}>
        {copy.privacy}
      </p>
      <p className="public-explore__search-status" role="status">
        {state.status !== 'idle' && copy[state.status]}
      </p>
      {state.status === 'found' && (
        <ul className="public-explore__search-results">
          {state.places.map((place) => (
            <li key={place.id}>
              <button
                type="button"
                aria-current={selectedId === place.id ? 'true' : undefined}
                onClick={() => onSelect(place)}
              >
                <MapPin size={16} aria-hidden="true" />
                <span dir="auto">{place.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <a className="public-explore__search-credit" href="https://www.openstreetmap.org/copyright">
        {copy.credit}
      </a>
    </form>
  );
}
