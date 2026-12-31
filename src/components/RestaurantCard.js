import { showToast } from './Toast.js';
import { sounds } from '../utils/audio.js';
import { getRestaurantCoverImage } from '../utils/foodImages.js';
import { openTableBookingModal } from './TableBookingModal.js';
import { esc } from '../utils/escapeHtml.js';
import { offerText } from '../utils/text.js';
import { icon } from '../utils/icons.js';

function getFavorites() {
  try {
    return JSON.parse(localStorage.getItem('fooddash_favs') || '[]');
  } catch {
    return [];
  }
}

function toggleFavorite(id) {
  sounds.playPop();
  const favs = getFavorites();
  const isFav = favs.includes(id);
  localStorage.setItem('fooddash_favs', JSON.stringify(isFav ? favs.filter(favId => favId !== id) : [...favs, id]));
  showToast(isFav ? 'Removed from favourites' : 'Saved to favourites', isFav ? 'heart' : 'heart-fill');

  // The list above is what the page uses; the account copy is best effort
  fetch(`/api/restaurants/user/favorites/${id}`, { method: 'POST' }).catch(() => {});

  return !isFav;
}

export function renderRestaurantCard(restaurant, onClick, { isLead = false } = {}) {
  const card = document.createElement('article');
  const isClosed = restaurant.isOutletOpen === false;
  card.className = `restaurant-card ${isLead ? 'restaurant-card--lead' : ''} ${isClosed ? 'is-closed' : ''}`;
  card.id = `restaurant-card-${restaurant.id}`;

  const isFav = getFavorites().includes(restaurant.id);
  const photo = (restaurant.image && !restaurant.image.includes('/images/rest'))
    ? restaurant.image
    : getRestaurantCoverImage(restaurant.name, restaurant.cuisines);

  card.innerHTML = `
    <div class="restaurant-card__image-wrap">
      <img class="restaurant-card__image" src="${esc(photo)}" data-food="${esc(`${restaurant.name} ${restaurant.cuisines.join(' ')}`)}" alt="" loading="lazy" />
      ${isClosed ? '<span class="restaurant-card__closed">Closed now</span>' : ''}
      ${restaurant.offer ? `<span class="restaurant-card__offer">${esc(offerText(restaurant.offer))}</span>` : ''}
      <button class="restaurant-card__fav-btn ${isFav ? 'is-fav' : ''}" aria-label="Favourite ${esc(restaurant.name)}" aria-pressed="${isFav}">
        ${icon(isFav ? 'heart-fill' : 'heart')}
      </button>
    </div>
    <div class="restaurant-card__info">
      <h3 class="restaurant-card__name"><button class="restaurant-card__open" style="text-align: left;">${esc(restaurant.name)}</button></h3>
      <span class="rating" aria-label="Rated ${esc(restaurant.rating)} out of 5">${icon('star-fill')} ${esc(restaurant.rating)}</span>
      <p class="restaurant-card__cuisines">${esc(restaurant.cuisines.join(', '))}</p>
      <p class="restaurant-card__meta"><b>${esc(restaurant.deliveryTime)}</b>, ${esc(restaurant.distance)} away, ₹${esc(restaurant.priceForTwo)} for two</p>
      <button class="card-book-btn">Book a table</button>
    </div>
  `;

  const favBtn = card.querySelector('.restaurant-card__fav-btn');
  favBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isNowFav = toggleFavorite(restaurant.id);
    favBtn.classList.toggle('is-fav', isNowFav);
    favBtn.setAttribute('aria-pressed', isNowFav);
    favBtn.innerHTML = icon(isNowFav ? 'heart-fill' : 'heart');
  });

  card.querySelector('.card-book-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    openTableBookingModal(restaurant);
  });

  card.addEventListener('click', () => onClick(restaurant.id));

  return card;
}
