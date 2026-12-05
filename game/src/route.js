// Fuel-and-time route planner for Astral Cartographer. Every route in the
// game is a decision: a direct burn is faster but thirstier, swinging by a
// station costs time and saves fuel, and fuel is what strands you. These
// pure functions price both options so the HUD can show the trade-off
// before the pilot commits to a waypoint.

// Fuel burned per unit of distance at full thrust (matches main.js:
// 0.8 fuel per second at ~300 u/s, so ~0.0027 fuel per unit).
export const FUEL_PER_UNIT = 0.0027;
// Cruise speed used to estimate the time a leg takes, in units per second.
export const CRUISE_SPEED = 300;

export function routeDistance(fromX, fromY, toX, toY) {
  return Math.hypot(toX - fromX, toY - fromY);
}

// Fuel a direct burn from (fromX, fromY) to (toX, toY) costs, in fuel points.
export function planRouteFuelCost(fromX, fromY, toX, toY) {
  return Math.ceil(routeDistance(fromX, fromY, toX, toY) * FUEL_PER_UNIT);
}

// Time a leg takes at cruise speed, in seconds.
export function estimateRouteTime(fromX, fromY, toX, toY) {
  return Math.ceil(routeDistance(fromX, fromY, toX, toY) / CRUISE_SPEED);
}

// Compare the direct burn against swinging by the station first. Refuelling
// at the station resets the tank, so the via-station leg only pays for the
// station-to-target stretch; the price is the extra time it takes.
export function chooseCheaperRoute(ship, target, station) {
  const directCost = planRouteFuelCost(ship.x, ship.y, target.x, target.y);
  const directTime = estimateRouteTime(ship.x, ship.y, target.x, target.y);
  const viaCost = planRouteFuelCost(station.x, station.y, target.x, target.y);
  const viaTime = estimateRouteTime(ship.x, ship.y, station.x, station.y)
    + estimateRouteTime(station.x, station.y, target.x, target.y);
  const saved = Math.max(0, directCost - viaCost);
  const extraTime = Math.max(0, viaTime - directTime);
  return {
    route: saved > 0 && ship.fuel < directCost + 20 ? 'via-station' : 'direct',
    directCost,
    directTime,
    viaCost,
    viaTime,
    saved,
    extraTime,
  };
}

// Can the ship afford the direct burn and still keep a reserve to get home?
export function canAffordDirectBurn(ship, target, reserve = 20) {
  return ship.fuel >= planRouteFuelCost(ship.x, ship.y, target.x, target.y) + reserve;
}
