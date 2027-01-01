// ============================================================
// Hero: a thali you order from. Each plate opens that kind of food.
// ============================================================
import { decodeText } from '../motion/decodeText.js';

const PLATES = [
  { category: 'biryani', label: 'Biryani', image: 'biryani', x: 50, y: 50, size: 37 },
  { category: 'pizza', label: 'Pizza', image: 'pizza', x: 50, y: 18, size: 27 },
  { category: 'sushi', label: 'Sushi', image: 'sushi', x: 78, y: 34, size: 26 },
  { category: 'healthy', label: 'Salads', image: 'healthy', x: 78, y: 67, size: 27 },
  { category: 'bbq', label: 'Grills', image: 'bbq', x: 50, y: 83, size: 26 },
  { category: 'north-indian', label: 'Curries', image: 'north-indian', x: 22, y: 67, size: 27 },
  { category: 'momos', label: 'Momos', image: 'momos', x: 22, y: 34, size: 25 }
];

function mealQuestion(hour = new Date().getHours()) {
  if (hour < 5) return 'Up late and hungry?';
  if (hour < 11) return 'What’s for breakfast?';
  if (hour < 16) return 'What’s for lunch?';
  if (hour < 19) return 'Time for a snack?';
  return 'What’s for dinner?';
}

export function renderHeroBanner({ onSearch, onCategory }) {
  const section = document.createElement('section');
  section.className = 'hero';
  section.id = 'hero-banner';

  section.innerHTML = `
    <div class="container hero__grid">
      <div>
        <h1 class="hero__title"></h1>
        <p class="hero__subtitle">Pick a plate, or search for the dish you have in mind.</p>
        <form class="hero__search-bar" role="search">
          <input type="search" class="hero__search-input" id="hero-search-input" placeholder="Biryani, dosa, a restaurant" aria-label="Search dishes and restaurants" autocomplete="off" />
          <button class="btn btn-primary btn-lg" id="hero-search-btn">Search</button>
        </form>
      </div>
      <div class="thali">
        <div class="thali__tray"></div>
        ${PLATES.map((p, i) => `
          <button class="thali__dish" data-category="${p.category}" style="--x: ${p.x}%; --y: ${p.y}%; --d: ${p.size}%; --i: ${i};">
            <img src="/images/plates/${p.image}.webp" alt="" />
            <span>${p.label}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `;

  decodeText(section.querySelector('.hero__title'), mealQuestion());

  section.querySelector('.hero__search-bar').addEventListener('submit', (e) => {
    e.preventDefault();
    const query = section.querySelector('#hero-search-input').value.trim();
    if (query.length >= 2) onSearch(query);
  });

  section.querySelectorAll('.thali__dish').forEach(dish => {
    dish.addEventListener('click', () => onCategory(dish.dataset.category));
  });

  return section;
}
