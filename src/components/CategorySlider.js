// ============================================================
// Plates row: pick a kind of food
// ============================================================
import { categories } from '../data/restaurants.js';
import { getFoodImage } from '../utils/foodImages.js';

const PLATES = {
  biryani: 'biryani', pizza: 'pizza', burgers: 'burger', chinese: 'chinese', momos: 'momos', sushi: 'sushi',
  'street-food': 'street-food', desserts: 'desserts', 'south-indian': 'south-indian', thali: 'north-indian',
  'north-indian': 'thali', bbq: 'bbq', 'ice-cream': 'ice-cream', coffee: 'coffee', healthy: 'healthy-bowl'
};

const plateFor = ({ id, name }) => PLATES[id] ? `/images/plates/${PLATES[id]}.webp` : getFoodImage(name);

export function renderCategorySlider(onCategoryClick) {
  const section = document.createElement('section');
  section.className = 'categories';
  section.id = 'categories-section';

  // Foods we have our own plate for come first
  const ordered = [...categories].sort((a, b) => !PLATES[a.id] - !PLATES[b.id]);

  section.innerHTML = `
    <div class="container">
      <h2 class="sr-only">Pick a kind of food</h2>
      <div class="categories__slider" id="category-slider">
        ${ordered.map(cat => `
          <button class="category-pill" data-category="${cat.id}" aria-pressed="false">
            <img src="${plateFor(cat)}" data-food="${cat.name}" alt="" width="88" height="88" />
            <span>${cat.name}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `;

  const pills = section.querySelectorAll('.category-pill');

  // Shows which plate is picked; null clears it
  section.setCategory = (category) => pills.forEach(pill => {
    const isPicked = pill.dataset.category === category;
    pill.classList.toggle('active', isPicked);
    pill.setAttribute('aria-pressed', isPicked);
    if (isPicked) {
      const row = pill.parentElement;
      row.scrollTo({ left: pill.offsetLeft - row.offsetLeft - row.clientWidth / 2 + pill.clientWidth / 2, behavior: 'smooth' });
    }
  });

  pills.forEach(pill => pill.addEventListener('click', () => {
    onCategoryClick(pill.classList.contains('active') ? null : pill.dataset.category);
  }));

  return section;
}
