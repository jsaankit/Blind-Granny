/**
 * Lightweight 8-direction A* for the mansion's X/Z navigation plane.
 * The caller supplies collision checks so this module stays engine-independent.
 */
function keyOf(x, z) {
  return `${x},${z}`;
}

function heapPush(heap, node) {
  let index = heap.length;
  heap.push(node);
  while (index > 0) {
    const parent = (index - 1) >> 1;
    if (heap[parent].f <= node.f) break;
    heap[index] = heap[parent];
    index = parent;
  }
  heap[index] = node;
}

function heapPop(heap) {
  if (!heap.length) return null;
  const first = heap[0];
  const last = heap.pop();
  if (heap.length) {
    let index = 0;
    while (true) {
      const left = index * 2 + 1;
      const right = left + 1;
      if (left >= heap.length) break;
      let child = left;
      if (right < heap.length && heap[right].f < heap[left].f) child = right;
      if (heap[child].f >= last.f) break;
      heap[index] = heap[child];
      index = child;
    }
    heap[index] = last;
  }
  return first;
}

const heuristic = (a, b) => {
  const dx = Math.abs(a.x - b.x);
  const dz = Math.abs(a.z - b.z);
  return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz);
};

/**
 * Returns compressed world-space waypoints (x/z) from start to end.
 * Empty means the points share a grid cell or no route could be found;
 * inspect isWalkable / caller distance to distinguish those cases.
 */
export function findPath2D(start, end, {
  step = 1,
  maxNodes = 2800,
  maxGoalSnap = 4,
  bounds = { minX: -48, maxX: 48, minZ: -48, maxZ: 48 },
  isWalkable
} = {}) {
  if (typeof isWalkable !== 'function' || !(step > 0)) return [];

  const toCell = point => ({
    x: Math.round(point.x / step),
    z: Math.round(point.z / step)
  });
  const inBounds = cell =>
    cell.x * step >= bounds.minX && cell.x * step <= bounds.maxX &&
    cell.z * step >= bounds.minZ && cell.z * step <= bounds.maxZ;
  const walkCache = new Map();
  const walkable = cell => {
    if (!inBounds(cell)) return false;
    const key = keyOf(cell.x, cell.z);
    if (!walkCache.has(key)) walkCache.set(key, Boolean(isWalkable(cell.x * step, cell.z * step)));
    return walkCache.get(key);
  };

  const nearestWalkable = (point, maxRadius) => {
    const center = toCell(point);
    if (walkable(center)) return center;
    for (let radius = 1; radius <= maxRadius; radius++) {
      const candidates = [];
      for (let dx = -radius; dx <= radius; dx++) {
        const dz = radius - Math.abs(dx);
        for (const sign of dz === 0 ? [1] : [1, -1]) {
          const cell = { x: center.x + dx, z: center.z + dz * sign };
          if (walkable(cell)) candidates.push(cell);
        }
      }
      if (candidates.length) {
        candidates.sort((a, b) =>
          ((a.x - center.x) ** 2 + (a.z - center.z) ** 2) -
          ((b.x - center.x) ** 2 + (b.z - center.z) ** 2)
        );
        return candidates[0];
      }
    }
    return null;
  };

  const startCell = nearestWalkable(start, 2);
  const goalCell = nearestWalkable(end, maxGoalSnap);
  if (!startCell || !goalCell) return [];
  if (startCell.x === goalCell.x && startCell.z === goalCell.z) return [];

  const open = [];
  const startKey = keyOf(startCell.x, startCell.z);
  const goalKey = keyOf(goalCell.x, goalCell.z);
  const cameFrom = new Map();
  const gScore = new Map([[startKey, 0]]);
  const closed = new Set();
  heapPush(open, { ...startCell, key: startKey, f: heuristic(startCell, goalCell) });

  const directions = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
    [1, 1, Math.SQRT2], [1, -1, Math.SQRT2],
    [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]
  ];
  let visited = 0;

  while (open.length && visited < maxNodes) {
    const current = heapPop(open);
    if (!current || closed.has(current.key)) continue;
    if (current.key === goalKey) {
      const cells = [];
      let cursor = goalKey;
      while (cursor !== startKey) {
        const [x, z] = cursor.split(',').map(Number);
        cells.push({ x: x * step, z: z * step });
        cursor = cameFrom.get(cursor);
        if (!cursor) return [];
      }
      cells.reverse();

      // Remove intermediate cells on straight and diagonal runs.
      if (cells.length < 3) return cells;
      const compressed = [cells[0]];
      let previousDirection = {
        x: Math.sign(cells[0].x - startCell.x * step),
        z: Math.sign(cells[0].z - startCell.z * step)
      };
      for (let i = 1; i < cells.length; i++) {
        const previous = cells[i - 1];
        const currentCell = cells[i];
        const direction = {
          x: Math.sign(currentCell.x - previous.x),
          z: Math.sign(currentCell.z - previous.z)
        };
        if (direction.x !== previousDirection.x || direction.z !== previousDirection.z) {
          compressed.push(previous);
        }
        previousDirection = direction;
      }
      compressed.push(cells[cells.length - 1]);
      return compressed;
    }

    closed.add(current.key);
    visited++;
    const currentCost = gScore.get(current.key) ?? Infinity;

    for (const [dx, dz, moveCost] of directions) {
      const next = { x: current.x + dx, z: current.z + dz };
      if (!walkable(next)) continue;
      if (dx && dz) {
        if (!walkable({ x: current.x + dx, z: current.z }) ||
            !walkable({ x: current.x, z: current.z + dz })) continue;
      }
      const nextKey = keyOf(next.x, next.z);
      if (closed.has(nextKey)) continue;
      const tentative = currentCost + moveCost;
      if (tentative >= (gScore.get(nextKey) ?? Infinity)) continue;
      cameFrom.set(nextKey, current.key);
      gScore.set(nextKey, tentative);
      heapPush(open, { ...next, key: nextKey, f: tentative + heuristic(next, goalCell) });
    }
  }
  return [];
}
