import assert from 'node:assert/strict';
import { findPath2D } from '../src/game/pathfinding.js';

const bounds = { minX: 0, maxX: 8, minZ: 0, maxZ: 6 };
const wallWithGap = (x, z) => x === 3 && z !== 4;

const route = findPath2D(
  { x: 1, z: 1 },
  { x: 6, z: 1 },
  { bounds, isWalkable: (x, z) => !wallWithGap(x, z) }
);
assert.ok(route.length > 0, 'A* should find a route through the wall opening');
function expandPath(start, points) {
  const expanded = [];
  let cursor = { x: start.x, z: start.z };
  for (const destination of points) {
    const dx = Math.sign(destination.x - cursor.x);
    const dz = Math.sign(destination.z - cursor.z);
    while (cursor.x !== destination.x || cursor.z !== destination.z) {
      cursor = { x: cursor.x + dx, z: cursor.z + dz };
      expanded.push(cursor);
    }
  }
  return expanded;
}
const expandedRoute = expandPath({ x: 1, z: 1 }, route);
assert.ok(expandedRoute.some(point => point.x === 3 && point.z === 4), 'expanded route should pass through the only opening');
for (const point of expandedRoute) {
  assert.equal(wallWithGap(point.x, point.z), false, 'route segments must not cross a blocked grid cell');
}

const cornerBlocked = (x, z) =>
  (x === 1 && z === 0) || (x === 0 && z === 1);
const cornerRoute = findPath2D(
  { x: 0, z: 0 },
  { x: 1, z: 1 },
  { bounds: { minX: 0, maxX: 2, minZ: 0, maxZ: 2 }, isWalkable: (x, z) => !cornerBlocked(x, z) }
);
assert.deepEqual(cornerRoute, [], 'diagonal movement must not cut between two blocked orthogonal cells');

const sealedRoute = findPath2D(
  { x: 0, z: 2 },
  { x: 4, z: 2 },
  {
    bounds: { minX: 0, maxX: 4, minZ: 0, maxZ: 4 },
    isWalkable: (x, z) => x !== 2
  }
);
assert.deepEqual(sealedRoute, [], 'A* should return no path through a sealed wall');

const snapped = findPath2D(
  { x: 0, z: 1 },
  { x: 3, z: 1 },
  {
    bounds: { minX: 0, maxX: 4, minZ: 0, maxZ: 3 },
    maxGoalSnap: 2,
    isWalkable: (x, z) => !(x === 3 && z === 1)
  }
);
assert.ok(snapped.length > 0, 'blocked sound locations should snap to a nearby reachable floor cell');
assert.notDeepEqual(snapped.at(-1), { x: 3, z: 1 }, 'snapped route must not finish inside the blocked cell');

console.log('PASS: A* wall routing, corner safety, sealed walls, and blocked-goal snapping');
