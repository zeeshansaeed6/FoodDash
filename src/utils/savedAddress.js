// A saved address on one line
export const addressLine = ({ houseNo, street, area, city, pincode }) =>
  [houseNo, street, area, [city, pincode].filter(Boolean).join(' ')].filter(Boolean).join(', ');

// The order people drag their addresses into, kept on this device
const ORDER_KEY = 'fooddash_address_order';

function savedOrder() {
  try {
    return JSON.parse(localStorage.getItem(ORDER_KEY)) || [];
  } catch {
    return [];
  }
}

export const saveAddressOrder = (ids) => localStorage.setItem(ORDER_KEY, JSON.stringify(ids));

// Addresses added since the last sort go to the end
export function inSavedOrder(addresses = []) {
  const order = savedOrder();
  const place = ({ id }) => order.includes(String(id)) ? order.indexOf(String(id)) : order.length;
  return [...addresses].sort((a, b) => place(a) - place(b));
}
