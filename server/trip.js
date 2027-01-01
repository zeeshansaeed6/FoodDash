const KM_PER_DEGREE = 111;

// Where the simulated rider is, `progress` (0 to 1) of the way from the restaurant to the customer
export function simulateTrip({ restaurantLocation: from, customerLocation: to }, progress) {
  const done = Math.min(1, progress);
  const km = Math.hypot(to.lat - from.lat, (to.lng - from.lng) * Math.cos(from.lat * Math.PI / 180)) * KM_PER_DEGREE;
  const kmLeft = km * (1 - done);
  const hasArrived = done === 1;

  return {
    status: hasArrived ? 'delivered' : kmLeft < 0.5 ? 'arriving' : 'on_the_way',
    distanceRemainingKm: Number(kmLeft.toFixed(1)),
    etaMins: hasArrived ? 0 : Math.max(1, Math.floor(kmLeft * 4)),
    speedKmh: hasArrived ? 0 : Math.floor(Math.random() * 20) + 20, // 20-40 km/h
    lat: from.lat + (to.lat - from.lat) * done,
    lng: from.lng + (to.lng - from.lng) * done
  };
}
