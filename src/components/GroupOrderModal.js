// ============================================================
// Group Order Room & Split-Bill Calculator ("Order with Friends")
// ============================================================
import { 
  getGroupSession, 
  startGroupSession, 
  addGroupParticipant, 
  leaveGroupSession, 
  getCart, 
  getCartTotal,
  onGroupChange
} from './CartState.js';
import { showToast } from './Toast.js';
import { sounds } from '../utils/audio.js';
import { getCurrentUser } from '../api/client.js';
import { esc } from '../utils/escapeHtml.js';
import { dialogHtml } from '../utils/dialog.js';
import { icon } from '../utils/icons.js';
import { avatarStack } from '../utils/avatar.js';
import { rolling } from '../motion/rollingNumber.js';

let modalOverlayEl = null;

export function initGroupOrderModal() {
  if (modalOverlayEl) return;
  modalOverlayEl = document.createElement('div');
  modalOverlayEl.className = 'login-overlay';
  modalOverlayEl.id = 'group-order-modal-overlay';
  document.body.appendChild(modalOverlayEl);

  onGroupChange(() => {
    if (modalOverlayEl.classList.contains('active')) {
      renderGroupOrderView();
    }
  });
}

export function openGroupOrderModal() {
  if (!modalOverlayEl) initGroupOrderModal();
  modalOverlayEl.classList.add('active');
  document.body.style.overflow = 'hidden';
  sounds.playPop();
  renderGroupOrderView();
}

export function closeGroupOrderModal() {
  if (modalOverlayEl) {
    modalOverlayEl.classList.remove('active');
    document.body.style.overflow = '';
  }
}

function renderGroupOrderView() {
  if (!modalOverlayEl) return;

  const session = getGroupSession();
  const cart = getCart();

  if (!session) {
    // Creation / Join View
    modalOverlayEl.innerHTML = dialogHtml({
      title: 'Order as a group',
      subtitle: 'Add everyone’s name, pick who each dish is for, and we work out what each person owes.',
      closeId: 'group-close-btn',
      width: 500,
      body: `
        <div class="login-modal__input-group">
          <label class="login-modal__label" for="group-room-name">Name this order</label>
          <input type="text" id="group-room-name" placeholder="Friday biryani" class="login-modal__input" />
        </div>
        <div class="login-modal__input-group">
          <label class="login-modal__label" for="group-host-name">Your name</label>
          <input type="text" id="group-host-name" value="${esc(getCurrentUser()?.name || '')}" class="login-modal__input" autocomplete="name" />
        </div>
        <fieldset>
          <legend class="login-modal__label">Split the bill</legend>
          <div class="pay-options">
            <label class="custom-pay-sub"><input type="radio" name="group-split-mode" value="itemized" checked /> By what each person ate</label>
            <label class="custom-pay-sub"><input type="radio" name="group-split-mode" value="equal" /> Equally</label>
          </div>
        </fieldset>
      `,
      footer: '<button class="btn btn-primary btn-lg" id="group-create-btn">Start group order</button>'
    });

    modalOverlayEl.querySelector('#group-close-btn').addEventListener('click', closeGroupOrderModal);

    modalOverlayEl.querySelector('#group-create-btn').addEventListener('click', () => {
      const room = modalOverlayEl.querySelector('#group-room-name').value.trim() || 'Group order';
      const host = modalOverlayEl.querySelector('#group-host-name').value.trim() || 'Me';
      const mode = modalOverlayEl.querySelector('input[name="group-split-mode"]:checked')?.value || 'itemized';

      startGroupSession(room, host, mode);
      sounds.playSuccess();
      showToast(`${room} started`, 'users');
    });

    return;
  }

  // Active Session View & Bill Split
  const total = getCartTotal();
  const deliveryFee = total > 199 ? 0 : 25;
  const tax = Math.round(total * 0.05);
  const platformFee = 6;
  const grandTotal = total > 0 ? total + deliveryFee + tax + platformFee : 0;

  // Compute breakdown per participant
  const memberTotals = {};
  session.participants.forEach(p => {
    memberTotals[p] = { items: [], subtotal: 0, shareOfFees: 0, totalDue: 0 };
  });

  cart.items.forEach(item => {
    const owner = item.participant || session.participants[0] || 'Unassigned';
    if (!memberTotals[owner]) {
      memberTotals[owner] = { items: [], subtotal: 0, shareOfFees: 0, totalDue: 0 };
    }
    const itemCost = (item.unitPrice || item.price) * item.qty;
    memberTotals[owner].items.push({ name: item.name, qty: item.qty, price: itemCost });
    memberTotals[owner].subtotal += itemCost;
  });

  const totalParticipants = session.participants.length || 1;
  const totalFees = deliveryFee + tax + platformFee;

  Object.keys(memberTotals).forEach(p => {
    if (session.splitMode === 'equal') {
      memberTotals[p].totalDue = grandTotal > 0 ? Math.round(grandTotal / totalParticipants) : 0;
    } else {
      // Itemized: item cost + proportional share of taxes/delivery
      const ratio = total > 0 ? memberTotals[p].subtotal / total : 1 / totalParticipants;
      memberTotals[p].shareOfFees = Math.round(totalFees * ratio);
      memberTotals[p].totalDue = memberTotals[p].subtotal + memberTotals[p].shareOfFees;
    }
  });

  const isEqual = session.splitMode === 'equal';
  modalOverlayEl.innerHTML = dialogHtml({
    title: esc(session.roomName),
    subtitle: grandTotal ? `₹${grandTotal} so far` : 'No dishes yet',
    closeId: 'group-close-btn',
    width: 560,
    body: `
      ${avatarStack(session.participants)}
      <form class="coupon-form" id="group-add-member-form" style="margin: 0;">
        <input type="text" id="group-new-member-name" placeholder="Add someone by name" aria-label="Name" class="login-modal__input" autocomplete="off" style="text-transform: none;" />
        <button class="btn btn-outline" id="group-add-member-btn">Add</button>
      </form>

      <div>
        <div class="split-row" style="align-items: center;">
          <h3 class="dialog__label" style="margin: 0;">Who owes what</h3>
          <div class="diet-switch" role="group" aria-label="Split the bill">
            <button class="diet-btn group-mode-btn ${isEqual ? '' : 'active'}" data-mode="itemized">By dish</button>
            <button class="diet-btn group-mode-btn ${isEqual ? 'active' : ''}" data-mode="equal">Equally</button>
          </div>
        </div>
        ${Object.entries(memberTotals).map(([name, info]) => `
          <div class="row">
            <div>
              <b>${esc(name)}</b>
              <small>${info.items.length ? esc(info.items.map(it => `${it.qty} × ${it.name}`).join(', ')) : 'Nothing picked yet'}</small>
              ${!isEqual && info.shareOfFees > 0 ? `<small>Includes ₹${info.shareOfFees} of tax and fees</small>` : ''}
            </div>
            <strong>${rolling(`owes-${name}`, `₹${info.totalDue}`)}</strong>
          </div>
        `).join('')}
      </div>

      <div class="cart-drawer__chips">
        <button class="btn btn-outline btn-sm" id="group-share-bill-btn">${icon('copy')} Copy the split</button>
        <button class="btn btn-outline btn-sm" id="group-copy-invite-btn">${icon('copy')} Copy invite</button>
      </div>
    `,
    footer: `
      <button class="btn btn-ghost btn-lg" id="group-leave-btn">End group order</button>
      <button class="btn btn-primary btn-lg" id="group-order-now-btn">Pick dishes</button>
    `
  });

  // Attach Listeners
  modalOverlayEl.querySelector('#group-close-btn').addEventListener('click', closeGroupOrderModal);

  modalOverlayEl.querySelector('#group-order-now-btn').addEventListener('click', () => {
    closeGroupOrderModal();
  });

  // Add Member
  const inputEl = modalOverlayEl.querySelector('#group-new-member-name');
  modalOverlayEl.querySelector('#group-add-member-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = inputEl.value.trim();
    if (name) {
      addGroupParticipant(name);
      sounds.playPop();
      renderGroupOrderView();
      modalOverlayEl.querySelector('#group-new-member-name').focus();
    }
  });

  // Toggle Mode
  modalOverlayEl.querySelectorAll('.group-mode-btn').forEach(btn => btn.addEventListener('click', () => {
    session.splitMode = btn.dataset.mode;
    localStorage.setItem('fooddash_group_session', JSON.stringify(session));
    sounds.playPop();
    renderGroupOrderView();
  }));

  // Copy invite
  modalOverlayEl.querySelector('#group-copy-invite-btn').addEventListener('click', () => {
    const inviteText = `I’m ordering food: ${session.roomName}. Look at the menu and tell me what you want: ${window.location.origin}`;
    navigator.clipboard?.writeText(inviteText);
    sounds.playPop();
    showToast('Invite copied', 'copy');
  });

  // Share split
  modalOverlayEl.querySelector('#group-share-bill-btn').addEventListener('click', () => {
    let billMsg = `${session.roomName}: ₹${grandTotal} in total\n\n`;
    Object.keys(memberTotals).forEach(p => {
      billMsg += `${p}: ₹${memberTotals[p].totalDue}\n`;
    });
    navigator.clipboard?.writeText(billMsg);
    sounds.playPop();
    showToast('Split copied', 'copy');
  });

  // Leave / End
  modalOverlayEl.querySelector('#group-leave-btn').addEventListener('click', () => {
    if (confirm('End this group order? The dishes stay in your cart.')) {
      leaveGroupSession();
      sounds.playPop();
      showToast('Group order ended', 'users');
    }
  });
}
