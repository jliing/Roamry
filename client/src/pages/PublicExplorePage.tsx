import { Compass, LocateFixed, Minus, Moon, Plus, Sun } from 'lucide-react';
import { CircleMarker, MapContainer } from 'react-leaflet';
import { Link } from 'react-router';
import ContainerResizeWatcher from '../components/Map/ContainerResizeWatcher';
import { VectorBasemap } from '../components/Map/VectorBasemap';
import { MAP_MAX_ZOOM, OFM_DARK, OFM_POSITRON } from '../constants/mapDefaults';
import GuestPlaceSearch from './publicExplore/GuestPlaceSearch';
import './publicExplore/publicExplore.css';
import { usePublicExplore } from './publicExplore/usePublicExplore';

const WORLD_CENTER: [number, number] = [24, 8];

export default function PublicExplorePage() {
  const {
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
    toggleTheme,
  } = usePublicExplore();
  const themeLabel = dark ? copy.light : copy.dark;
  const ThemeIcon = dark ? Sun : Moon;

  return (
    <div className="public-explore" data-theme={dark ? 'dark' : 'light'} lang={selectedLanguage} dir="ltr">
      <header className="public-explore__header">
        <div className="public-explore__brand">
          <span className="public-explore__brand-mark">
            <Compass size={23} aria-hidden="true" />
          </span>
          <span>Roamry</span>
        </div>
        <div className="public-explore__header-actions">
          <select
            aria-label={copy.language}
            value={selectedLanguage}
            onChange={(event) => changeLanguage(event.currentTarget.value)}
          >
            <option value="en" lang="en">
              English
            </option>
            <option value="zh" lang="zh">
              简体中文
            </option>
            <option value="ms" lang="ms">
              Bahasa Melayu
            </option>
          </select>
          <button
            type="button"
            className="public-explore__icon-button"
            aria-label={themeLabel}
            title={themeLabel}
            onClick={toggleTheme}
          >
            <ThemeIcon size={18} aria-hidden="true" />
          </button>
          <Link className="public-explore__sign-in" to="/login">
            {copy.signIn}
          </Link>
        </div>
      </header>

      <main className="public-explore__layout">
        <div className="public-explore__intro">
          <p className="public-explore__tagline" lang="en">
            Collect moments, not miles.
          </p>
          <h1>{copy.title}</h1>
          <p className="public-explore__directions">{copy.directions}</p>
          <GuestPlaceSearch
            key={selectedLanguage}
            language={selectedLanguage}
            selectedId={selectedPlace?.id}
            onSelect={selectPlace}
          />
          <button type="button" className="public-explore__locate" disabled={locating} onClick={() => void locate()}>
            <LocateFixed size={20} aria-hidden="true" />
            {locating ? copy.locating : copy.locate}
          </button>
          <p className="public-explore__privacy">{copy.privacy}</p>
          <p className="public-explore__location-status" role="status">
            {locationError ? copy[locationError] : position && !locating ? copy.located : ''}
          </p>
        </div>

        <section className="public-explore__map-frame" aria-label={copy.map}>
          <MapContainer
            className="public-explore__map"
            ref={setMap}
            center={WORLD_CENTER}
            zoom={initialZoom}
            minZoom={1}
            maxZoom={MAP_MAX_ZOOM}
            zoomControl={false}
            scrollWheelZoom={false}
            worldCopyJump
          >
            <ContainerResizeWatcher />
            <VectorBasemap style={dark ? OFM_DARK : OFM_POSITRON} />
            {position && (
              <CircleMarker
                center={[position.lat, position.lng]}
                radius={8}
                interactive={false}
                pathOptions={{ className: 'public-explore__location-marker', fillOpacity: 1, weight: 3 }}
              />
            )}
            {selectedPlace && (
              <CircleMarker
                center={[selectedPlace.lat, selectedPlace.lng]}
                radius={9}
                interactive={false}
                pathOptions={{ className: 'public-explore__place-marker', fillOpacity: 1, weight: 3 }}
              />
            )}
          </MapContainer>
          <div className="public-explore__map-actions">
            <button
              type="button"
              aria-label={copy.zoomIn}
              title={copy.zoomIn}
              disabled={!map}
              onClick={() => map?.zoomIn()}
            >
              <Plus size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={copy.zoomOut}
              title={copy.zoomOut}
              disabled={!map}
              onClick={() => map?.zoomOut()}
            >
              <Minus size={20} aria-hidden="true" />
            </button>
          </div>
        </section>
      </main>

      <footer className="public-explore__footer">
        <a href="https://github.com/jliing/Roamry">{copy.source}</a>
      </footer>
    </div>
  );
}
