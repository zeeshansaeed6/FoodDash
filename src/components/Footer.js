// ============================================================
// Footer
// ============================================================
import { openOrderHistoryModal } from './OrderHistoryModal.js';
import { openLocationModal } from './LocationModal.js';

export function renderFooter() {
  const footer = document.createElement('footer');
  footer.className = 'footer';
  footer.id = 'main-footer';

  footer.innerHTML = `
    <div class="container footer__grid">
      <div>
        <span class="wordmark">fooddash</span>
        <p>Food from the kitchens around you, brought to your door or served at a table you booked.</p>
      </div>
      <nav aria-label="Footer">
        <button id="footer-orders">Your orders</button>
        <button id="footer-city">Change city</button>
        <a href="#partner">Run a restaurant</a>
        <a href="#rider">Deliver with us</a>
      </nav>
    </div>
  `;

  footer.querySelector('#footer-orders').addEventListener('click', openOrderHistoryModal);
  footer.querySelector('#footer-city').addEventListener('click', openLocationModal);

  return footer;
}
