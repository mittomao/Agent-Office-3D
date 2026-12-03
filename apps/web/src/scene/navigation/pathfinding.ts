import { ANCHORS, WALKABLE_AREA, type AnchorId } from "../layout";

export interface Point2D {
  x: number;
  z: number;
}

const CELL_SIZE = 0.5;
const AGENT_PADDING = 0.28;

interface GridBounds {
  minX: number;
  minZ: number;
  cols: number;
  rows: number;
}

const MAIN_RECT = WALKABLE_AREA.rectangles[0] ?? {
  id: "fallback",
  minX: -7.5,
  maxX: 7.5,
  minZ: -6.5,
  maxZ: 6.5,
};

const GRID_BOUNDS: GridBounds = {
  minX: MAIN_RECT.minX,
  minZ: MAIN_RECT.minZ,
  cols: Math.floor((MAIN_RECT.maxX - MAIN_RECT.minX) / CELL_SIZE) + 1,
  rows: Math.floor((MAIN_RECT.maxZ - MAIN_RECT.minZ) / CELL_SIZE) + 1,
};

function toGrid(p: Point2D): { col: number; row: number } {
  const col = Math.max(0, Math.min(GRID_BOUNDS.cols - 1, Math.round((p.x - GRID_BOUNDS.minX) / CELL_SIZE)));
  const row = Math.max(0, Math.min(GRID_BOUNDS.rows - 1, Math.round((p.z - GRID_BOUNDS.minZ) / CELL_SIZE)));
  return { col, row };
}

function toWorld(col: number, row: number): Point2D {
  return {
    x: GRID_BOUNDS.minX + col * CELL_SIZE,
    z: GRID_BOUNDS.minZ + row * CELL_SIZE,
  };
}

function isBlocked(col: number, row: number): boolean {
  const { x, z } = toWorld(col, row);
  const inRect = WALKABLE_AREA.rectangles.some(
    (r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ,
  );
  if (!inRect) return true;

  return WALKABLE_AREA.obstacles.some(
    (o) =>
      x >= o.minX - AGENT_PADDING &&
      x <= o.maxX + AGENT_PADDING &&
      z >= o.minZ - AGENT_PADDING &&
      z <= o.maxZ + AGENT_PADDING,
  );
}

function findNearestWalkable(col: number, row: number): { col: number; row: number } {
  if (!isBlocked(col, row)) return { col, row };
  for (let radius = 1; radius <= 6; radius += 1) {
    for (let dc = -radius; dc <= radius; dc += 1) {
      for (let dr = -radius; dr <= radius; dr += 1) {
        const nc = col + dc;
        const nr = row + dr;
        if (nc >= 0 && nc < GRID_BOUNDS.cols && nr >= 0 && nr < GRID_BOUNDS.rows && !isBlocked(nc, nr)) {
          return { col: nc, row: nr };
        }
      }
    }
  }
  return { col, row };
}

const NEIGHBORS: readonly [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

export function resolveTargetPoint(target: AnchorId | Point2D): { point: Point2D; rotationY?: number } {
  if (typeof target === "string") {
    const anchor = ANCHORS[target];
    return {
      point: { x: anchor.position[0], z: anchor.position[2] },
      rotationY: anchor.rotationY,
    };
  }
  return { point: target };
}

export function findPath(start: Point2D, end: Point2D): Point2D[] {
  const startCell = findNearestWalkable(toGrid(start).col, toGrid(start).row);
  const endCell = findNearestWalkable(toGrid(end).col, toGrid(end).row);

  const key = (c: number, r: number): number => r * GRID_BOUNDS.cols + c;
  const startKey = key(startCell.col, startCell.row);
  const endKey = key(endCell.col, endCell.row);

  if (startKey === endKey) {
    return [end];
  }

  const open = new Set<number>([startKey]);
  const cameFrom = new Map<number, number>();
  const gScore = new Map<number, number>([[startKey, 0]]);
  const fScore = new Map<number, number>([
    [startKey, Math.hypot(endCell.col - startCell.col, endCell.row - startCell.row)],
  ]);

  while (open.size > 0) {
    let current = -1;
    let lowestF = Infinity;
    for (const candidate of open) {
      const f = fScore.get(candidate) ?? Infinity;
      if (f < lowestF) {
        lowestF = f;
        current = candidate;
      }
    }

    if (current === endKey) {
      const points: Point2D[] = [];
      let trace: number | undefined = current;
      while (trace !== undefined && trace !== startKey) {
        const c = trace % GRID_BOUNDS.cols;
        const r = Math.floor(trace / GRID_BOUNDS.cols);
        points.push(toWorld(c, r));
        trace = cameFrom.get(trace);
      }
      points.reverse();
      if (points.length > 0) {
        points[points.length - 1] = end;
      } else {
        points.push(end);
      }
      return points;
    }

    open.delete(current);
    const curCol = current % GRID_BOUNDS.cols;
    const curRow = Math.floor(current / GRID_BOUNDS.cols);
    const curG = gScore.get(current) ?? Infinity;

    for (const [dc, dr, cost] of NEIGHBORS) {
      const nc = curCol + dc;
      const nr = curRow + dr;
      if (nc < 0 || nc >= GRID_BOUNDS.cols || nr < 0 || nr >= GRID_BOUNDS.rows) continue;
      if (isBlocked(nc, nr)) continue;
      if (dc !== 0 && dr !== 0 && (isBlocked(curCol + dc, curRow) || isBlocked(curCol, curRow + dr))) {
        continue;
      }

      const nKey = key(nc, nr);
      const tentativeG = curG + cost;
      if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
        cameFrom.set(nKey, current);
        gScore.set(nKey, tentativeG);
        fScore.set(nKey, tentativeG + Math.hypot(endCell.col - nc, endCell.row - nr));
        open.add(nKey);
      }
    }
  }

  return [end];
}
