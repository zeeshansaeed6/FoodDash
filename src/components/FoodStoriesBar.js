// ============================================================
// Reels on the home page
// ============================================================
import { foodReels } from '../data/foodReelsData.js';
import { openFoodReelsModal } from './FoodReelsModal.js';
import { icon } from '../utils/icons.js';
import { esc } from '../utils/escapeHtml.js';
import { enableDepthCarousel } from '../motion/depthCarousel.js';

export function renderFoodStoriesBar() {
  const section = document.createElement('section');
  section.className = 'home-section';
  section.id = 'food-stories-bar';

  section.innerHTML = `
    <div class="container">
      <div class="section-header">
        <h2 class="section-title">Watch it, then order it</h2>
        <div class="reels__buttons">
          <button class="icon-btn" id="reels-previous" aria-label="Previous reel">${icon('caret-left')}</button>
          <button class="icon-btn" id="reels-next" aria-label="Next reel">${icon('caret-right')}</button>
          <button class="btn btn-outline" id="btn-open-all-reels">Watch all</button>
        </div>
      </div>
    </div>
    <div class="reels">
      ${foodReels.map((reel, idx) => `
        <div class="reels__slot">
          <button class="reel food-story-bubble" data-idx="${idx}">
            <img src="${esc(reel.dish.image)}" alt="${esc(reel.dish.name)}" loading="lazy" />
            <span class="reel__play">${icon('play-fill')}</span>
            <span class="reel__label">${esc(reel.dish.name)}</span>
          </button>
        </div>
      `).join('')}
    </div>
  `;

  section.querySelectorAll('.food-story-bubble').forEach(reel => {
    reel.addEventListener('click', () => openFoodReelsModal(parseInt(reel.dataset.idx, 10)));
  });
  section.querySelector('#btn-open-all-reels').addEventListener('click', () => openFoodReelsModal(0));

  enableDepthCarousel(section.querySelector('.reels'), {
    previous: section.querySelector('#reels-previous'),
    next: section.querySelector('#reels-next'),
    start: Math.floor(foodReels.length / 2)
  });

  return section;
}
