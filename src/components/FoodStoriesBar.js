// ============================================================
// Reels on the home page
// ============================================================
import { foodReels } from '../data/foodReelsData.js';
import { openFoodReelsModal } from './FoodReelsModal.js';
import { icon } from '../utils/icons.js';
import { esc } from '../utils/escapeHtml.js';

export function renderFoodStoriesBar() {
  const section = document.createElement('section');
  section.className = 'home-section';
  section.id = 'food-stories-bar';

  section.innerHTML = `
    <div class="container">
      <div class="section-header">
        <h2 class="section-title">Watch it, then order it</h2>
        <button class="btn btn-outline" id="btn-open-all-reels">Watch all</button>
      </div>
      <div class="reels">
        ${foodReels.map((reel, idx) => `
          <button class="reel food-story-bubble" data-idx="${idx}">
            <img src="${esc(reel.dish.image)}" alt="${esc(reel.dish.name)}" loading="lazy" />
            <span class="reel__play">${icon('play-fill')}</span>
            <span class="reel__label">${esc(reel.dish.name)}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `;

  section.querySelectorAll('.food-story-bubble').forEach(reel => {
    reel.addEventListener('click', () => openFoodReelsModal(parseInt(reel.dataset.idx, 10)));
  });
  section.querySelector('#btn-open-all-reels').addEventListener('click', () => openFoodReelsModal(0));

  return section;
}
