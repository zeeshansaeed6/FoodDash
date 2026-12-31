// A person's first initial, shown in a round badge
export const avatarFor = ({ name } = {}) => (name || '?').trim().charAt(0).toUpperCase();
