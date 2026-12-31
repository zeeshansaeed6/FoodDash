// ============================================================
// Customer Reviews & Ratings Modal
// ============================================================
import { showToast } from './Toast.js';
import { sounds } from '../utils/audio.js';
import { getCurrentUser } from '../api/client.js';
import { esc } from '../utils/escapeHtml.js';
import { dialogHtml } from '../utils/dialog.js';
import { icon } from '../utils/icons.js';

let reviewsModalEl = null;
let currentRestaurantId = null;
let currentRestaurantName = '';

export function initReviewsModal() {
  reviewsModalEl = document.createElement('div');
  reviewsModalEl.className = 'login-overlay';
  reviewsModalEl.id = 'reviews-modal-overlay';
  document.body.appendChild(reviewsModalEl);
}

export function openReviewsModal(restaurantId, restaurantName = '') {
  currentRestaurantId = restaurantId;
  currentRestaurantName = restaurantName;
  reviewsModalEl.classList.add('active');
  document.body.style.overflow = 'hidden';
  renderReviewsContent();
}

export function closeReviewsModal() {
  if (reviewsModalEl) {
    reviewsModalEl.classList.remove('active');
    document.body.style.overflow = '';
  }
}

async function fetchReviews(restaurantId) {
  try {
    const res = await fetch(`/api/restaurants/${restaurantId}/reviews`).then(r => r.json());
    return res;
  } catch (e) {
    return { failed: true };
  }
}

async function renderReviewsContent() {
  if (!reviewsModalEl) return;

  const data = await fetchReviews(currentRestaurantId);
  const reviews = data.reviews || [];
  const count = data.count || reviews.length;

  reviewsModalEl.innerHTML = dialogHtml({
    title: esc(currentRestaurantName || 'Reviews'),
    subtitle: count ? `<span class="rating">${icon('star-fill')} ${esc(data.averageRating)}</span> from ${esc(count)} ${count === 1 ? 'review' : 'reviews'}` : '',
    closeId: 'reviews-close-btn',
    width: 600,
    body: `
      <div>
        ${data.failed ? '<p>The reviews didn’t load. Check your connection and open this again.</p>'
          : reviews.length === 0 ? '<p>Nobody has reviewed this place yet. Yours would be the first.</p>'
          : reviews.map(rev => `
            <article class="review">
              <header><b>${esc(rev.userName)}</b> <span class="rating">${icon('star-fill')} ${esc(rev.rating)}</span> <small>${esc(rev.date)}</small></header>
              <p>${esc(rev.comment)}</p>
              ${rev.dishes?.length > 0 ? `<small>Ordered ${esc(rev.dishes.join(', '))}</small>` : ''}
            </article>
          `).join('')}
      </div>

      <form id="add-review-form" class="login-modal__form">
        <h3 class="dialog__label" style="margin: 0;">Write a review</h3>
        <div class="stars" role="radiogroup" aria-label="Rating">
          ${[1, 2, 3, 4, 5].map(star => `<button type="button" class="star-btn" data-star="${star}" role="radio" aria-label="${star} out of 5">${icon('star-fill')}</button>`).join('')}
        </div>
        <div class="login-modal__input-group">
          <label class="login-modal__label" for="rev-name-input">Your name</label>
          <input type="text" id="rev-name-input" class="login-modal__input" value="${esc(getCurrentUser()?.name || '')}" required />
        </div>
        <div class="login-modal__input-group">
          <label class="login-modal__label" for="rev-comment-input">What did you eat, and how was it?</label>
          <textarea id="rev-comment-input" class="login-modal__input" rows="3" required></textarea>
        </div>
        <button type="submit" class="btn btn-primary btn-lg">Post review</button>
      </form>
    `
  });

  // Bind close
  reviewsModalEl.querySelector('#reviews-close-btn').addEventListener('click', closeReviewsModal);

  // Star selector
  let selectedRating = 5;
  const starButtons = [...reviewsModalEl.querySelectorAll('.star-btn')];
  const showRating = () => starButtons.forEach(btn => {
    const star = Number(btn.dataset.star);
    btn.classList.toggle('active', star <= selectedRating);
    btn.setAttribute('aria-checked', star === selectedRating);
  });
  starButtons.forEach(btn => btn.addEventListener('click', () => {
    selectedRating = Number(btn.dataset.star);
    showRating();
  }));
  showRating();

  // Form Submit
  reviewsModalEl.querySelector('#add-review-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const userName = reviewsModalEl.querySelector('#rev-name-input').value.trim();
    const comment = reviewsModalEl.querySelector('#rev-comment-input').value.trim();

    try {
      const res = await fetch(`/api/restaurants/${currentRestaurantId}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userName,
          rating: selectedRating,
          comment
        })
      }).then(r => r.json());

      if (res.success) {
        sounds.playSuccess();
        showToast('Review posted', 'star-fill');
        renderReviewsContent();
      } else {
        showToast(res.message || 'Your review wasn’t posted. Try again.', 'warning');
      }
    } catch (err) {
      showToast('Your review wasn’t posted. Check your connection and try again.', 'warning');
    }
  });
}
