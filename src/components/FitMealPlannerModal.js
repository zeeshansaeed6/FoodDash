// ============================================================
// Meal planner: a day of meals around a goal
// ============================================================
import { addToCart } from './CartState.js';
import { showToast } from './Toast.js';
import { sounds } from '../utils/audio.js';
import { FITMEAL_PLANS, FITMEAL_KITCHEN, fitMealItem } from '../../shared/specialItems.js';
import { dialogHtml } from '../utils/dialog.js';
import { icon } from '../utils/icons.js';

let modalOverlayEl = null;

const GOALS = [
  { id: 'muscle', name: 'Build muscle', icon: 'barbell', calMul: 1.15, pRatio: 0.35, cRatio: 0.45, fRatio: 0.20 },
  { id: 'fatloss', name: 'Lose fat', icon: 'fire', calMul: 0.82, pRatio: 0.40, cRatio: 0.35, fRatio: 0.25 },
  { id: 'keto', name: 'Low carb', icon: 'avocado', calMul: 0.90, pRatio: 0.30, cRatio: 0.10, fRatio: 0.60 },
  { id: 'endurance', name: 'Endurance', icon: 'lightning', calMul: 1.10, pRatio: 0.25, cRatio: 0.55, fRatio: 0.20 },
  { id: 'balanced', name: 'Balanced', icon: 'bowl', calMul: 1.00, pRatio: 0.30, cRatio: 0.45, fRatio: 0.25 }
];

let userGoal = 'muscle';
let userWeight = 70; // kg
let userActivity = 'moderate';

const ACTIVITY = { sedentary: 'Mostly sitting', light: 'A little active', moderate: 'Active', heavy: 'Very active' };

export function initFitMealPlannerModal() {
  if (modalOverlayEl) return;
  modalOverlayEl = document.createElement('div');
  modalOverlayEl.className = 'login-overlay';
  modalOverlayEl.id = 'fitmeal-modal-overlay';
  document.body.appendChild(modalOverlayEl);
}

export function openFitMealPlannerModal() {
  if (!modalOverlayEl) initFitMealPlannerModal();
  modalOverlayEl.classList.add('active');
  document.body.style.overflow = 'hidden';
  sounds.playPop();
  renderFitMealView();
}

export function closeFitMealPlannerModal() {
  if (modalOverlayEl) {
    modalOverlayEl.classList.remove('active');
    document.body.style.overflow = '';
  }
}

function calculateMacros() {
  const goalObj = GOALS.find(g => g.id === userGoal) || GOALS[0];
  let baseBmr = userWeight * 24;
  let actMultiplier = userActivity === 'sedentary' ? 1.2 : userActivity === 'light' ? 1.375 : userActivity === 'moderate' ? 1.55 : 1.75;
  let targetCalories = Math.round(baseBmr * actMultiplier * goalObj.calMul);
  let proteinGrams = Math.round((targetCalories * goalObj.pRatio) / 4);
  let carbsGrams = Math.round((targetCalories * goalObj.cRatio) / 4);
  let fatsGrams = Math.round((targetCalories * goalObj.fRatio) / 9);

  return { targetCalories, proteinGrams, carbsGrams, fatsGrams, goalObj };
}

function renderFitMealView() {
  if (!modalOverlayEl) return;

  const { targetCalories, proteinGrams, carbsGrams, fatsGrams, goalObj } = calculateMacros();
  const mealPlan = FITMEAL_PLANS[userGoal] || FITMEAL_PLANS.muscle;
  const total = (key) => mealPlan.reduce((sum, m) => sum + m[key], 0);
  const target = (label, need, planned, unit) => `
    <div>
      <dt>${label}</dt>
      <dd>${planned} <small>of ${need} ${unit}</small></dd>
      <progress max="${need}" value="${Math.min(planned, need)}" aria-label="${label}: ${planned} of ${need} ${unit}"></progress>
    </div>
  `;

  modalOverlayEl.innerHTML = dialogHtml({
    title: 'Plan a day of meals',
    subtitle: 'Four meals picked around your goal. Targets are a rough guide, not medical advice.',
    closeId: 'fitmeal-close-btn',
    width: 760,
    body: `
      <div class="tile-grid tile-grid--5">
        ${GOALS.map(g => `<button class="choice fit-goal-card ${g.id === userGoal ? 'active' : ''}" data-goal="${g.id}" aria-pressed="${g.id === userGoal}">${icon(g.icon)}${g.name}</button>`).join('')}
      </div>
      <div class="split-row">
        <label><span class="dialog__label">Your weight in kg</span><input type="number" class="login-modal__input" id="fit-weight-input" value="${userWeight}" min="40" max="150" /></label>
        <label><span class="dialog__label">On a normal day</span>
          <select class="login-modal__input" id="fit-activity-select">
            ${Object.entries(ACTIVITY).map(([id, label]) => `<option value="${id}" ${id === userActivity ? 'selected' : ''}>${label}</option>`).join('')}
          </select>
        </label>
      </div>
      <dl class="facts">
        ${target('Calories', targetCalories, total('calories'), 'kcal')}
        ${target('Protein', proteinGrams, total('protein'), 'g')}
        ${target('Carbs', carbsGrams, total('carbs'), 'g')}
        ${target('Fat', fatsGrams, total('fats'), 'g')}
      </dl>
      <div>
        ${mealPlan.map((m, idx) => `
          <div class="row">
            <img src="${m.image}" data-food="${m.name}" alt="" />
            <div>
              <small>${m.meal.replace(' (', ', ').replace(')', '')}</small>
              <b>${m.name}</b>
              <small>${m.rest}. ${m.calories} kcal, ${m.protein} g protein</small>
            </div>
            <strong>₹${m.price}</strong>
            <button class="btn btn-outline btn-sm fit-add-single-btn" data-meal-idx="${idx}" aria-label="Add ${m.name}">Add</button>
          </div>
        `).join('')}
      </div>
    `,
    footer: `
      <button class="btn btn-outline btn-lg" id="fitmeal-download-btn">${icon('download-simple')} Save plan</button>
      <button class="btn btn-primary btn-lg" id="fitmeal-add-all-btn">Add all four, ₹${total('price')}</button>
    `
  });

  modalOverlayEl.querySelector('#fitmeal-close-btn').addEventListener('click', closeFitMealPlannerModal);

  modalOverlayEl.querySelectorAll('.fit-goal-card').forEach(btn => btn.addEventListener('click', () => {
    userGoal = btn.dataset.goal;
    renderFitMealView();
  }));
  modalOverlayEl.querySelector('#fit-weight-input').addEventListener('change', (e) => {
    userWeight = Math.min(150, Math.max(40, parseInt(e.target.value, 10) || 70));
    renderFitMealView();
  });
  modalOverlayEl.querySelector('#fit-activity-select').addEventListener('change', (e) => {
    userActivity = e.target.value;
    renderFitMealView();
  });

  const addMeal = (idx) => addToCart(fitMealItem(userGoal, idx), FITMEAL_KITCHEN.id, FITMEAL_KITCHEN.name);
  modalOverlayEl.querySelectorAll('.fit-add-single-btn').forEach(btn => btn.addEventListener('click', () => {
    addMeal(Number(btn.dataset.mealIdx));
    sounds.playPop();
    showToast(`${mealPlan[btn.dataset.mealIdx].name} added`);
  }));
  modalOverlayEl.querySelector('#fitmeal-add-all-btn').addEventListener('click', () => {
    mealPlan.forEach((_, idx) => addMeal(idx));
    sounds.playWinCoin();
    showToast('All four meals added');
    closeFitMealPlannerModal();
  });

  modalOverlayEl.querySelector('#fitmeal-download-btn').addEventListener('click', () => {
    const lines = mealPlan.map(m => `${m.meal}\n${m.name}, ${m.rest}\n${m.calories} kcal, ${m.protein} g protein, ${m.carbs} g carbs, ${m.fats} g fat, ₹${m.price}`);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([`Meal plan: ${goalObj.name}\n\n${lines.join('\n\n')}\n`], { type: 'text/plain' }));
    link.download = 'fooddash-meal-plan.txt';
    link.click();
    URL.revokeObjectURL(link.href);
  });
}
