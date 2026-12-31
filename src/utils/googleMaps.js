import { Loader } from '@googlemaps/js-api-loader';
import { showToast } from '../components/Toast.js';
import { dialogHtml } from './dialog.js';
import { esc } from './escapeHtml.js';
import { icon } from './icons.js';

// The same three colours on every map, whatever the theme, because they sit on satellite photos
const PIN = { rider: '#ffc526', restaurant: '#c3232c', home: '#15753f' };
const ROUTE = '#ffc526';

const markerHtml = (iconName, colour, size = 32) => `
  <span class="map-marker" style="width: ${size}px; height: ${size}px; background: ${colour}; color: ${colour === PIN.rider ? '#34123f' : '#fff'};">${icon(iconName)}</span>
`;

const mapMessage = (text) => `<p class="map-message">${text}</p>`;

let googleMapsLoaded = false;
let googleMapsPromise = null;

// Retrieve user's configured Google Maps API Key or fallback
export function getGoogleMapsApiKey() {
  return localStorage.getItem('fooddash_google_maps_key') || '';
}

export function setGoogleMapsApiKey(key) {
  if (key) {
    localStorage.setItem('fooddash_google_maps_key', key.trim());
  } else {
    localStorage.removeItem('fooddash_google_maps_key');
  }
}

export function openGoogleMapsKeyModal() {
  const existing = document.getElementById('gmaps-key-modal-overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.className = 'login-overlay active';
  overlay.id = 'gmaps-key-modal-overlay';

  const currentKey = getGoogleMapsApiKey();

  overlay.innerHTML = dialogHtml({
    title: 'Google Maps key',
    subtitle: 'Add your own key to use Google Maps. Leave it empty to use the built-in map.',
    closeId: 'gmaps-key-close',
    width: 480,
    body: `
      <div class="login-modal__input-group">
        <label class="login-modal__label" for="gmaps-key-input">Maps JavaScript API key</label>
        <input type="text" id="gmaps-key-input" value="${esc(currentKey)}" class="login-modal__input" autocomplete="off" spellcheck="false" />
      </div>
    `,
    footer: `
      <button class="btn btn-outline btn-lg" id="gmaps-key-clear">Remove key</button>
      <button class="btn btn-primary btn-lg" id="gmaps-key-save">Save key</button>
    `
  });

  document.body.appendChild(overlay);

  overlay.querySelector('#gmaps-key-close').addEventListener('click', () => overlay.remove());
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });

  overlay.querySelector('#gmaps-key-clear').addEventListener('click', () => {
    setGoogleMapsApiKey('');
    overlay.remove();
    showToast('Using the built-in map', 'map-trifold');
  });

  overlay.querySelector('#gmaps-key-save').addEventListener('click', () => {
    const val = overlay.querySelector('#gmaps-key-input').value;
    setGoogleMapsApiKey(val);
    overlay.remove();
    showToast('Key saved', 'check');
    setTimeout(() => {
      window.location.reload();
    }, 800);
  });
}

// Load Google Maps JavaScript API
export async function loadGoogleMapsApi() {
  if (googleMapsLoaded && window.google && window.google.maps) {
    return window.google.maps;
  }

  if (googleMapsPromise) return googleMapsPromise;

  const apiKey = getGoogleMapsApiKey();

  googleMapsPromise = (async () => {
    try {
      const loader = new Loader({
        apiKey: apiKey || 'AIzaSyDVjACMifeJ1LLqDSKNA2qXocm16tqbgnQ', // Fallback key
        version: 'weekly',
        libraries: ['maps', 'marker', 'geometry', 'places']
      });

      const google = await loader.load();
      googleMapsLoaded = true;
      return google.maps;
    } catch (err) {
      console.warn('Google Maps JS API load notice:', err);
      return null;
    }
  })();

  return googleMapsPromise;
}

// --------------------------------------------------------------------------
// 1. MOUNT ACTIVE REAL-TIME DELIVERY GPS RADAR
// --------------------------------------------------------------------------
export async function mountActiveGoogleMap(container, {
  origin = { lat: 12.9352, lng: 77.6245, label: 'Restaurant' },
  destination = { lat: 12.9279, lng: 77.6271, label: 'Customer Doorstep' },
  driverPos = { lat: 12.9315, lng: 77.6258, label: 'Valet' },
  speed = 28,
  heading = 45,
  distanceRemaining = '1.2 km',
  etaMins = 8,
  status = 'out_for_delivery',
  waypoints = [],
  zoom = 15,
  showControls = true,
  height = '260px'
} = {}) {
  container.style.position = 'relative';
  container.style.height = height;
  container.style.width = '100%';
  container.style.overflow = 'hidden';
  container.style.background = 'var(--clr-surface)';

  // Check if official Google Maps API is initialized
  const maps = await loadGoogleMapsApi();

  if (maps && window.google && window.google.maps && window.google.maps.Map) {
    try {
      const mapDiv = document.createElement('div');
      mapDiv.style.width = '100%';
      mapDiv.style.height = '100%';
      container.innerHTML = '';
      container.appendChild(mapDiv);

      const map = new maps.Map(mapDiv, {
        center: driverPos,
        zoom: zoom,
        mapTypeId: 'hybrid', // Real Satellite + Labels
        disableDefaultUI: !showControls,
        zoomControl: true,
        mapTypeControl: true,
        streetViewControl: false,
        fullscreenControl: true
      });

      new maps.Marker({
        position: origin,
        map,
        title: origin.label,
        icon: { url: 'https://maps.google.com/mapfiles/ms/icons/red-dot.png' }
      });

      new maps.Marker({
        position: destination,
        map,
        title: destination.label,
        icon: { url: 'https://maps.google.com/mapfiles/ms/icons/green-dot.png' }
      });

      const driverMarker = new maps.Marker({
        position: driverPos,
        map,
        title: 'Delivery Partner (Live GPS)',
        icon: { url: 'https://maps.google.com/mapfiles/ms/icons/blue-dot.png' }
      });

      const directionsService = new maps.DirectionsService();
      const directionsRenderer = new maps.DirectionsRenderer({
        map: map,
        suppressMarkers: true,
        polylineOptions: {
          strokeColor: ROUTE,
          strokeOpacity: 0.9,
          strokeWeight: 5
        }
      });
      
      directionsService.route({
        origin: origin,
        destination: destination,
        travelMode: maps.TravelMode.DRIVING
      }, (response, status) => {
        if (status === 'OK') {
          directionsRenderer.setDirections(response);
        } else {
          const routePath = new maps.Polyline({
            path: waypoints.length > 0 ? waypoints : [origin, driverPos, destination],
            geodesic: true,
            strokeColor: ROUTE,
            strokeOpacity: 0.9,
            strokeWeight: 4,
            map: map
          });
        }
      });

      return { map, driverMarker, routePath, maps };
    } catch (e) {
      console.warn('Fallback to High-Tech Real-Time Radar Map View:', e);
    }
  }

  // Fallback radar UI
  renderHighTechRadarView(container, {
    origin, destination, driverPos, speed, heading, distanceRemaining, etaMins, status, waypoints
  });
}

// --------------------------------------------------------------------------
// 2. MOUNT INTERACTIVE REAL-TIME PIN DROPPER MAP
// --------------------------------------------------------------------------
export async function mountInteractivePinDropper(container, {
  initialPos = { lat: 12.9716, lng: 77.5946, address: 'Bangalore' },
  onPinChange = null
} = {}) {
  container.style.position = 'relative';
  container.style.width = '100%';
  container.style.height = '210px';
  container.style.borderRadius = 'var(--radius-md)';
  container.style.overflow = 'hidden';
  container.style.background = 'var(--clr-surface)';

  const maps = await loadGoogleMapsApi();

  if (maps && window.google && window.google.maps && window.google.maps.Map) {
    try {
      const mapDiv = document.createElement('div');
      mapDiv.style.width = '100%';
      mapDiv.style.height = '100%';
      container.innerHTML = '';
      container.appendChild(mapDiv);

      const map = new maps.Map(mapDiv, {
        center: initialPos,
        zoom: 18,
        mapTypeId: 'hybrid', // Real satellite map for accurate pin dropping
        disableDefaultUI: true,
        zoomControl: true,
        gestureHandling: 'greedy'
      });

      const centerPin = document.createElement('div');
      centerPin.className = 'map-centre-pin';
      centerPin.innerHTML = icon('map-pin-fill');
      container.appendChild(centerPin);

      const updateCoords = () => {
        const center = map.getCenter();
        const lat = center.lat();
        const lng = center.lng();
        if (onPinChange) {
          onPinChange({ lat, lng });
        }
      };

      map.addListener('drag', updateCoords);
      map.addListener('dragend', updateCoords);
      map.addListener('zoom_changed', updateCoords);

      return { map };
    } catch (e) {
      console.warn('Fallback to Interactive Grid Pin Dropper:', e);
    }
  }

  renderFallbackPinDropper(container, initialPos, onPinChange);
}

export async function loadLeafletFallback() {
  if (window.L) return window.L;
  return new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(link);

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = () => resolve(window.L);
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

async function renderHighTechRadarView(container, data) {
  const { origin, destination, driverPos, speed, heading, distanceRemaining, waypoints } = data;
  container.innerHTML = mapMessage('Loading the map');
  
  try {
    const L = await loadLeafletFallback();
    container.innerHTML = '';
    const mapDiv = document.createElement('div');
    mapDiv.style.width = '100%';
    mapDiv.style.height = '100%';
    container.appendChild(mapDiv);

    const map = L.map(mapDiv, { zoomControl: false, attributionControl: false }).setView([driverPos.lat, driverPos.lng], 16);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 }).addTo(map);

    const markerIcon = (iconName, colour, size = 32) => L.divIcon({
      html: markerHtml(iconName, colour, size), className: '', iconSize: [size, size], iconAnchor: [size / 2, size / 2]
    });
    const driverIcon = markerIcon('moped-fill', PIN.rider, 42);

    L.marker([origin.lat, origin.lng], { icon: markerIcon('storefront', PIN.restaurant) }).addTo(map);
    L.marker([destination.lat, destination.lng], { icon: markerIcon('house-fill', PIN.home) }).addTo(map);
    const driverMarker = L.marker([driverPos.lat, driverPos.lng], { icon: driverIcon }).addTo(map);

    try {
      const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;
      const osrmRes = await fetch(osrmUrl);
      const osrmData = await osrmRes.json();
      if (osrmData.routes && osrmData.routes.length > 0) {
        const coords = osrmData.routes[0].geometry.coordinates;
        const osrmLatLngs = coords.map(c => [c[1], c[0]]); // convert [lng, lat] to [lat, lng]
        L.polyline(osrmLatLngs, { color: ROUTE, weight: 5 }).addTo(map);
      } else {
        throw new Error('No OSRM route found');
      }
    } catch (routeErr) {
      console.warn('Fallback to straight line routing:', routeErr);
      const routeLatLngs = waypoints && waypoints.length > 0 ? waypoints.map(wp => [wp.lat, wp.lng]) : [[origin.lat, origin.lng], [driverPos.lat, driverPos.lng], [destination.lat, destination.lng]];
      L.polyline(routeLatLngs, { color: ROUTE, weight: 4, dashArray: '8, 6' }).addTo(map);
    }
    
    map.fitBounds(L.latLngBounds([ [origin.lat, origin.lng], [destination.lat, destination.lng] ]), { padding: [30, 30] });

    // Store in a global variable for socket updates
    window._activeLeafletDriverMarker = driverMarker;
    window._activeLeafletMap = map;

  } catch (err) {
    container.innerHTML = mapMessage('The map didn’t load. The details below still update.');
  }
}

async function renderFallbackPinDropper(container, initialPos, onPinChange) {
  container.innerHTML = mapMessage('Loading the map');
  
  try {
    const L = await loadLeafletFallback();
    container.innerHTML = '';
    const mapDiv = document.createElement('div');
    mapDiv.style.width = '100%';
    mapDiv.style.height = '100%';
    mapDiv.style.cursor = 'crosshair';
    container.appendChild(mapDiv);

    const map = L.map(mapDiv, { zoomControl: false, attributionControl: false }).setView([initialPos.lat, initialPos.lng], 18);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 }).addTo(map);

    const crosshair = document.createElement('div');
    crosshair.className = 'map-centre-pin';
    crosshair.innerHTML = icon('map-pin-fill');
    container.appendChild(crosshair);

    const updateCoords = () => {
      const center = map.getCenter();
      if (onPinChange) onPinChange({ lat: center.lat, lng: center.lng });
    };

    map.on('move', updateCoords);
    map.on('moveend', updateCoords);
    
    // Allow external panning
    window._activeLeafletPinDropperMap = map;
  } catch (e) {
    container.innerHTML = mapMessage('The map didn’t load. Search for your area above instead.');
  }
}

