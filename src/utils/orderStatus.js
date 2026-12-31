const LABELS = {
  confirmed: 'Order received',
  preparing: 'Cooking',
  ready: 'Ready for pickup',
  rider_assigned: 'Rider picking up',
  out_for_delivery: 'On the way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  seated: 'Seated',
  completed: 'Finished'
};

export const statusLabel = (status = '') =>
  LABELS[status] || status.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());

const DONE = ['delivered', 'completed'];
export const statusBadge = (status) => `<span class="badge ${DONE.includes(status) ? 'badge-success' : 'badge-accent'}">${statusLabel(status)}</span>`;

export const formatDateTime = (date) =>
  new Date(date).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
