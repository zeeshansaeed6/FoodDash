// A saved address on one line
export const addressLine = ({ houseNo, street, area, city, pincode }) =>
  [houseNo, street, area, [city, pincode].filter(Boolean).join(' ')].filter(Boolean).join(', ');
