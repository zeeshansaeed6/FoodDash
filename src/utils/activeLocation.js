// Where the customer wants delivery, and so which city's restaurants they see
export let activeLocation = {
  cityId: 'bangalore',
  cityName: 'Bangalore',
  area: 'Koramangala 4th Block',
  fullTitle: 'Koramangala 4th Block, Bangalore',
  lat: 12.9352,
  lng: 77.6245
};

export function setActiveLocation(location) {
  activeLocation = location;
}
