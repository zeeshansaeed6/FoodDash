// ============================================================
// Reel viewer
// ============================================================
import { foodReels } from '../data/foodReelsData.js';
import { addToCart } from './CartState.js';
import { showToast } from './Toast.js';
import { esc } from '../utils/escapeHtml.js';
import { withoutEmoji } from '../utils/text.js';
import { icon } from '../utils/icons.js';

let reelsModalEl = null;
let currentReelIndex = 0;
let lastTapTime = 0;
let isCommentsOpen = false;

export function openFoodReelsModal(startIndex = 0) {
  currentReelIndex = Math.max(0, Math.min(startIndex, foodReels.length - 1));
  isCommentsOpen = false;

  const existing = document.getElementById('food-reels-modal-overlay');
  if (existing) existing.remove();

  reelsModalEl = document.createElement('div');
  reelsModalEl.className = 'reel-viewer';
  reelsModalEl.id = 'food-reels-modal-overlay';
  document.body.appendChild(reelsModalEl);
  document.body.style.overflow = 'hidden';

  renderCurrentReel();
  attachGlobalReelKeys();

  // Swipe to navigate (Mobile Touch)
  let startY = 0;
  reelsModalEl.addEventListener('touchstart', (e) => {
    startY = e.touches[0].clientY;
  }, { passive: true });

  reelsModalEl.addEventListener('touchend', (e) => {
    const endY = e.changedTouches[0].clientY;
    const diff = startY - endY;
    if (Math.abs(diff) > 50) {
      if (diff > 0 && currentReelIndex < foodReels.length - 1) {
        // Swipe Up -> Next
        currentReelIndex++;
        renderCurrentReel();
      } else if (diff < 0 && currentReelIndex > 0) {
        // Swipe Down -> Prev
        currentReelIndex--;
        renderCurrentReel();
      }
    }
  }, { passive: true });
}

function renderCurrentReel() {
  if (!reelsModalEl) return;
  const reel = foodReels[currentReelIndex];

  reelsModalEl.innerHTML = `
    <div class="reel-stage" role="dialog" aria-label="${esc(reel.dish.name)}" id="reel-phone-viewport">
      <img class="reel-stage__photo" id="reel-video-container" src="${reel.dish.image}" data-food="${esc(reel.dish.name)}" alt="${esc(reel.dish.name)}" />
      <div class="reel-stage__burst" id="reel-heart-burst-container"></div>

      <div class="reel-stage__top">
        <span><b>${esc(reel.creator.name)}</b> ${esc(reel.creator.handle)}</span>
        <span>${currentReelIndex + 1} of ${foodReels.length}</span>
      </div>

      <div class="reel-stage__tools">
        <button class="reel-tool ${reel.isLiked ? 'is-on' : ''}" id="btn-reel-like" aria-pressed="${Boolean(reel.isLiked)}" aria-label="Like">${icon(reel.isLiked ? 'heart-fill' : 'heart')}<span>${formatCount(reel.likes)}</span></button>
        <button class="reel-tool" id="btn-reel-comments" aria-label="Comments">${icon('chat')}<span>${reel.commentsCount}</span></button>
        <button class="reel-tool" id="btn-reel-share" aria-label="Share">${icon('arrow-up-right')}<span>Share</span></button>
      </div>

      <div class="reel-stage__caption">
        <h2>${esc(withoutEmoji(reel.title))}</h2>
        <p>${esc(withoutEmoji(reel.caption))}</p>
        <button class="reel-stage__order" id="btn-reel-1tap-add">
          <span><b>${esc(reel.dish.name)}</b><small>${esc(reel.dish.restaurantName)}</small></span>
          <strong>Add, ₹${reel.dish.price}</strong>
        </button>
      </div>

      <section class="reel-comments" id="reel-comments-drawer" ${isCommentsOpen ? '' : 'hidden'}>
        <header class="dialog__header">
          <h3 class="dialog__label" style="margin: 0;">Comments</h3>
          <button class="icon-btn" id="btn-close-comments" aria-label="Close comments">${icon('x')}</button>
        </header>
        <div class="reel-comments__list" id="reel-comments-list">
          ${reel.comments.map(c => `<p><b>${esc(c.user)}</b> <small>${esc(c.time)}</small><br />${esc(withoutEmoji(c.text))}</p>`).join('')}
        </div>
        <form class="coupon-form" id="reel-comment-form">
          <input type="text" class="login-modal__input" id="input-reel-comment" placeholder="Write a comment" aria-label="Write a comment" autocomplete="off" style="text-transform: none;" />
          <button class="btn btn-primary" id="btn-post-comment">Post</button>
        </form>
      </section>
    </div>

    <button class="reel-viewer__btn reel-viewer__close" id="btn-close-reels" aria-label="Close">${icon('x')}</button>
    <div class="reel-viewer__nav">
      <button class="reel-viewer__btn" id="btn-prev-reel" aria-label="Previous reel" ${currentReelIndex === 0 ? 'disabled' : ''}>${icon('caret-up')}</button>
      <button class="reel-viewer__btn" id="btn-next-reel" aria-label="Next reel" ${currentReelIndex === foodReels.length - 1 ? 'disabled' : ''}>${icon('caret-down')}</button>
    </div>
  `;

  bindReelEvents();
}

function bindReelEvents() {
  const reel = foodReels[currentReelIndex];

  // Close Reel Viewer
  reelsModalEl.querySelector('#btn-close-reels').addEventListener('click', closeFoodReelsModal);

  // Prev / Next Buttons
  reelsModalEl.querySelector('#btn-prev-reel')?.addEventListener('click', () => {
    if (currentReelIndex > 0) {
      currentReelIndex--;
      renderCurrentReel();
    }
  });

  reelsModalEl.querySelector('#btn-next-reel')?.addEventListener('click', () => {
    if (currentReelIndex < foodReels.length - 1) {
      currentReelIndex++;
      renderCurrentReel();
    }
  });

  // 1-Tap Add to Cart
  const addBtn = reelsModalEl.querySelector('#btn-reel-1tap-add');
  addBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    addToCart(reel.dish, reel.dish.restaurantId, reel.dish.restaurantName);
    addBtn.querySelector('strong').textContent = 'Added';
  });

  // Like Toggle with Animation
  const likeBtn = reelsModalEl.querySelector('#btn-reel-like');
  likeBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    reel.isLiked = !reel.isLiked;
    reel.likes += reel.isLiked ? 1 : -1;
    renderCurrentReel();
  });

  // Double-tap to Heart Burst
  const videoCont = reelsModalEl.querySelector('#reel-video-container');
  videoCont?.addEventListener('click', (e) => {
    const now = Date.now();
    if (now - lastTapTime < 320) {
      // Double tap detected
      if (!reel.isLiked) {
        reel.isLiked = true;
        reel.likes += 1;
        renderCurrentReel();
      }
      triggerHeartBurst();
    }
    lastTapTime = now;
  });

  // Comments Toggle
  reelsModalEl.querySelector('#btn-reel-comments')?.addEventListener('click', (e) => {
    e.stopPropagation();
    isCommentsOpen = true;
    const drawer = reelsModalEl.querySelector('#reel-comments-drawer');
    if (drawer) drawer.hidden = false;
  });

  reelsModalEl.querySelector('#btn-close-comments')?.addEventListener('click', (e) => {
    e.stopPropagation();
    isCommentsOpen = false;
    const drawer = reelsModalEl.querySelector('#reel-comments-drawer');
    if (drawer) drawer.hidden = true;
  });

  // Post Comment
  reelsModalEl.querySelector('#reel-comment-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = reelsModalEl.querySelector('#input-reel-comment');
    const val = inp?.value.trim();
    if (val) {
      reel.comments.unshift({ user: 'You', text: val, time: 'Just now' });
      reel.commentsCount++;
      inp.value = '';
      renderCurrentReel();
    }
  });

  // Share
  reelsModalEl.querySelector('#btn-reel-share')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (navigator.share) {
      try {
        await navigator.share({
          title: withoutEmoji(reel.title),
          text: withoutEmoji(reel.caption),
          url: window.location.href
        });
      } catch (err) {
        if (err.name !== 'AbortError') console.error('Share failed', err);
      }
    } else {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Link copied', 'copy');
    }
  });
}

function triggerHeartBurst() {
  const container = reelsModalEl?.querySelector('#reel-heart-burst-container');
  if (!container) return;

  container.innerHTML = icon('heart-fill');
  setTimeout(() => { container.innerHTML = ''; }, 700);
}

function attachGlobalReelKeys() {
  function handleKeyDown(e) {
    if (!reelsModalEl) {
      window.removeEventListener('keydown', handleKeyDown);
      return;
    }

    if (e.target.matches?.('input')) return;

    if (e.key === 'Escape') {
      closeFoodReelsModal();
    } else if (e.key === 'ArrowDown' || e.key === 'j') {
      if (currentReelIndex < foodReels.length - 1) {
        currentReelIndex++;
        renderCurrentReel();
      }
    } else if (e.key === 'ArrowUp' || e.key === 'k') {
      if (currentReelIndex > 0) {
        currentReelIndex--;
        renderCurrentReel();
      }
    }
  }

  window.addEventListener('keydown', handleKeyDown);
}

export function closeFoodReelsModal() {
  if (reelsModalEl) {
    reelsModalEl.remove();
    reelsModalEl = null;
    document.body.style.overflow = '';
  }
}

function formatCount(num) {
  if (num >= 1000) return (num / 1000).toFixed(1) + 'k';
  return num.toString();
}
