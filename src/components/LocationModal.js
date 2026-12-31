// ============================================================
// Location Selector Modal (Real-Time GPS, Map Pin Dropper & Search)
// ============================================================
import { showToast } from './Toast.js';
import { getCurrentUser, getPopularCities, searchLocations } from '../api/client.js';
import { mountInteractivePinDropper } from '../utils/googleMaps.js';
import { esc } from '../utils/escapeHtml.js';
import { activeLocation, setActiveLocation } from '../utils/activeLocation.js';
import { addressLine } from '../utils/savedAddress.js';
import { dialogHtml } from '../utils/dialog.js';
import { icon } from '../utils/icons.js';

export function getActiveDeliveryLocation() {
  return activeLocation;
}

let onLocationChangeCb = null;
let showSavedAddresses = () => {};

const GPS_LABEL = `${icon('crosshair')} Use my location`;
const CITIES = [['all', 'All cities'], ['bangalore', 'Bangalore'], ['mumbai', 'Mumbai'], ['delhi', 'Delhi NCR'], ['hyderabad', 'Hyderabad'], ['pune', 'Pune'], ['chennai', 'Chennai'], ['kolkata', 'Kolkata']];

export function createLocationModal(onChange) {
  onLocationChangeCb = onChange;
  const overlay = document.createElement('div');
  overlay.className = 'login-overlay';
  overlay.id = 'location-overlay';

  overlay.innerHTML = dialogHtml({
    title: 'Where should we deliver?',
    closeId: 'location-close-btn',
    width: 560,
    body: `
      <div class="field-icon">
        ${icon('search')}
        <input type="text" id="location-search-input" placeholder="Area, street or city" aria-label="Area, street or city" class="login-modal__input" autocomplete="off" />
      </div>

      <div class="cart-drawer__chips">
        <button class="btn btn-outline btn-sm" id="gps-detect-btn">${GPS_LABEL}</button>
        <button class="btn btn-outline btn-sm" id="toggle-map-pin-btn" aria-expanded="false">${icon('map-trifold')} <span>Choose on the map</span></button>
      </div>

      <div id="pindrop-map-wrapper" hidden></div>

      <div id="saved-addresses" hidden></div>

      <div class="chip-scroll" id="city-pills">
        ${CITIES.map(([id, name]) => `<button class="filter-chip ${id === 'all' ? 'active' : ''}" data-city="${id}">${name}</button>`).join('')}
      </div>

      <div id="location-results-container"><div id="location-list"></div></div>
    `
  });

  document.body.appendChild(overlay);

  // Close bindings
  overlay.querySelector('#location-close-btn').addEventListener('click', closeLocationModal);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeLocationModal();
  });

  const searchInput = overlay.querySelector('#location-search-input');
  const resultsList = overlay.querySelector('#location-list');
  const gpsBtn = overlay.querySelector('#gps-detect-btn');
  const toggleMapBtn = overlay.querySelector('#toggle-map-pin-btn');
  const mapWrapper = overlay.querySelector('#pindrop-map-wrapper');
  let searchDebounce;

  // Mount Pin Dropper
  let pinDropperMap = null;
  let pinDebounce;
  const mountMap = () => mountInteractivePinDropper(mapWrapper, {
    initialPos: { lat: activeLocation.lat || 12.9716, lng: activeLocation.lng || 77.5946, address: activeLocation.fullTitle },
    onPinChange: (coords) => {
      activeLocation.lat = coords.lat;
      activeLocation.lng = coords.lng;
      clearTimeout(pinDebounce);
      pinDebounce = setTimeout(() => nameTheSpot(coords), 500);
    }
  }).then(res => {
    if (res && res.map) pinDropperMap = res.map;
  });

  async function nameTheSpot({ lat, lng }) {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`);
      const { address } = await res.json();
      if (!address) return;
      const city = address.city || address.state_district || address.town || 'Nearby';
      const area = address.suburb || address.neighbourhood || address.road || city;
      Object.assign(activeLocation, { area, cityName: city, fullTitle: `${area}, ${city}` });
    } catch (e) {
      console.warn('Could not name this spot:', e);
    }
  }

  toggleMapBtn.addEventListener('click', () => {
    mapWrapper.hidden = !mapWrapper.hidden;
    toggleMapBtn.querySelector('span').textContent = mapWrapper.hidden ? 'Choose on the map' : 'Hide the map';
    toggleMapBtn.setAttribute('aria-expanded', !mapWrapper.hidden);
    if (!mapWrapper.hidden && !mapWrapper.children.length) mountMap();
  });

  // Real-Time GPS Geolocation & Reverse Geocoding
  gpsBtn.addEventListener('click', () => {
    gpsBtn.disabled = true;
    gpsBtn.innerHTML = `${icon('crosshair')} Finding you`;

    const handleSuccess = async (latitude, longitude) => {
      activeLocation.lat = latitude;
      activeLocation.lng = longitude;

      if (pinDropperMap && pinDropperMap.panTo) {
        pinDropperMap.panTo({ lat: latitude, lng: longitude });
      } else if (window._activeLeafletPinDropperMap) {
        window._activeLeafletPinDropperMap.panTo([latitude, longitude]);
      }

      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`);
        const data = await res.json();
        const city = data.address.city || data.address.state_district || data.address.town || data.address.village || 'My Location';
        const area = data.address.suburb || data.address.neighbourhood || data.address.road || city;
        const fullTitle = `${area}, ${city}`;

        activeLocation.cityId = city.toLowerCase().replace(/\s+/g, '_');
        activeLocation.cityName = city;
        activeLocation.area = area;
        activeLocation.fullTitle = fullTitle;

        showToast(`Delivering to ${fullTitle}`, 'map-pin');
      } catch (e) {
        const fallbackTitle = 'Your current location';
        activeLocation.cityId = 'gps_loc';
        activeLocation.cityName = 'Current Location';
        activeLocation.area = '';
        activeLocation.fullTitle = fallbackTitle;
        showToast('Delivering to your current location', 'map-pin');
      } finally {
        gpsBtn.disabled = false;
        gpsBtn.innerHTML = GPS_LABEL;
        closeLocationModal();
        if (onLocationChangeCb) onLocationChangeCb(activeLocation);
      }
    };

    const handleError = () => {
      gpsBtn.disabled = false;
      gpsBtn.innerHTML = GPS_LABEL;
      showToast('We couldn’t find you. Allow location access, or pick an area below.', 'warning');
    };

    if (window.ReactNativeWebView) {
      // Use Expo Native Location Bridge
      const successListener = (e) => {
        window.removeEventListener('nativeLocationSuccess', successListener);
        window.removeEventListener('nativeLocationError', errorListener);
        handleSuccess(e.detail.lat, e.detail.lng);
      };
      const errorListener = (e) => {
        window.removeEventListener('nativeLocationSuccess', successListener);
        window.removeEventListener('nativeLocationError', errorListener);
        handleError();
      };
      
      window.addEventListener('nativeLocationSuccess', successListener);
      window.addEventListener('nativeLocationError', errorListener);
      
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'REQUEST_LOCATION' }));
      return;
    }

    if (!navigator.geolocation) {
      handleError();
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => handleSuccess(position.coords.latitude, position.coords.longitude),
      (error) => handleError(),
      { timeout: 10000, enableHighAccuracy: true }
    );
  });

  // Load initial cities & areas
  async function loadPopularLocations(cityFilter = null) {
    const res = await getPopularCities();
    if (!res.success || !res.cities) return;

    let items = [];
    res.cities.forEach(city => {
      if (!cityFilter || city.id === cityFilter) {
        city.areas.forEach(area => {
          items.push({
            cityId: city.id,
            cityName: city.name,
            area: area,
            title: `${area}, ${city.name}`,
            subtitle: `${city.state}, ${city.country}`
          });
        });
      }
    });

    renderLocationItems(items);
  }

  function renderLocationItems(items) {
    if (items.length === 0) {
      resultsList.innerHTML = `
        <p>No match in our list. Press Enter to deliver there anyway.</p>
      `;
      return;
    }

    resultsList.innerHTML = items.map(item => `
      <button class="location-item ${item.title === activeLocation.fullTitle ? 'active' : ''}" 
           data-cityid="${esc(item.cityId || 'custom')}"
           data-cityname="${esc(item.cityName || item.title)}"
           data-area="${esc(item.area || '')}"
           data-title="${esc(item.title)}">
        <span class="location-item__icon">${icon('map-pin')}</span>
        <div>
          <div class="location-item__title">${esc(item.title)}</div>
          ${item.subtitle ? `<div class="location-item__desc">${esc(item.subtitle)}</div>` : ''}
        </div>
      </button>
    `).join('');

    resultsList.querySelectorAll('.location-item').forEach(item => {
      item.addEventListener('click', () => {
        const loc = {
          cityId: item.dataset.cityid,
          cityName: item.dataset.cityname,
          area: item.dataset.area,
          fullTitle: item.dataset.title
        };
        setLocation(loc);
      });
    });
  }

  function setLocation(loc) {
    setActiveLocation(loc);
    if (onLocationChangeCb) onLocationChangeCb(activeLocation);
    showToast(`Delivering to ${loc.fullTitle}`, 'map-pin');
    closeLocationModal();
  }

  // Live location search input
  searchInput.addEventListener('input', () => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(async () => {
      const q = searchInput.value.trim();
      if (!q) {
        loadPopularLocations();
        return;
      }

      const res = await searchLocations(q);
      if (res.success && res.results) {
        renderLocationItems(res.results);
      }
    }, 200);
  });

  // Enter to set custom location
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const q = searchInput.value.trim();
      if (q) {
        const capitalized = q.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        setLocation({
          cityId: 'custom',
          cityName: capitalized,
          area: '',
          fullTitle: capitalized
        });
      }
    }
  });

  // City filter chips
  overlay.querySelectorAll('#city-pills .filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      overlay.querySelectorAll('#city-pills .filter-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      const city = chip.dataset.city === 'all' ? null : chip.dataset.city;
      loadPopularLocations(city);
    });
  });

  showSavedAddresses = () => {
    const addresses = getCurrentUser()?.addresses || [];
    const list = overlay.querySelector('#saved-addresses');
    list.hidden = addresses.length === 0;
    list.innerHTML = addresses.map((addr, i) => `
      <button class="location-item ${addressLine(addr) === activeLocation.fullTitle ? 'active' : ''}" data-index="${i}">
        <span class="location-item__icon">${icon('house')}</span>
        <div>
          <div class="location-item__title">${esc(addr.label)}</div>
          <div class="location-item__desc">${esc(addressLine(addr))}</div>
        </div>
      </button>
    `).join('');
    list.querySelectorAll('.location-item').forEach(item => item.addEventListener('click', () => {
      const addr = addresses[item.dataset.index];
      setLocation({
        cityId: addr.city.toLowerCase().replace(/\s+/g, '_'),
        cityName: addr.city,
        area: addr.area,
        fullTitle: addressLine(addr)
      });
    }));
  };

  loadPopularLocations();
}

export function openLocationModal() {
  const overlay = document.getElementById('location-overlay');
  if (overlay) {
    showSavedAddresses();
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
    overlay.querySelector('#location-search-input')?.focus();
  }
}

export function closeLocationModal() {
  const overlay = document.getElementById('location-overlay');
  if (overlay) {
    overlay.classList.remove('active');
    document.body.style.overflow = '';
  }
}

export function getActiveLocation() {
  return activeLocation;
}
