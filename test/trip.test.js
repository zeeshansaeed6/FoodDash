import { describe, it, expect } from 'vitest';
import { simulateTrip } from '../server/trip.js';

const order = {
  restaurantLocation: { lat: 18.55, lng: 73.90 },
  customerLocation: { lat: 18.53, lng: 73.89 }
};

describe('simulated rider', () => {
  it('starts at the restaurant and ends at the customer', () => {
    expect(simulateTrip(order, 0)).toMatchObject({ ...order.restaurantLocation, status: 'on_the_way', distanceRemainingKm: 2.5 });
    const end = simulateTrip(order, 1);
    expect(end).toMatchObject({ status: 'delivered', distanceRemainingKm: 0, etaMins: 0, speedKmh: 0 });
    expect(end.lat).toBeCloseTo(18.53);
    expect(end.lng).toBeCloseTo(73.89);
  });

  it('is between the two on the way, and arriving when close', () => {
    expect(simulateTrip(order, 0.5).lat).toBeCloseTo(18.54);
    expect(simulateTrip(order, 0.9).status).toBe('arriving');
  });
});
