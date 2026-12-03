import { describe, expect, it } from "vitest";
import { ANCHORS, WALKABLE_AREA } from "../scene/layout";
import { findPath, resolveTargetPoint } from "../scene/navigation/pathfinding";

describe("grid A* pathfinding", () => {
  it("finds a valid obstacle-free path from lounge to desk-1", () => {
    const start = resolveTargetPoint("lounge-1").point;
    const end = resolveTargetPoint("desk-1").point;
    const path = findPath(start, end);

    expect(path.length).toBeGreaterThan(1);
    const last = path[path.length - 1];
    expect(last?.x).toBeCloseTo(end.x, 2);
    expect(last?.z).toBeCloseTo(end.z, 2);

    for (const waypoint of path.slice(0, -1)) {
      const hitsObstacle = WALKABLE_AREA.obstacles.some(
        (o) =>
          waypoint.x > o.minX &&
          waypoint.x < o.maxX &&
          waypoint.z > o.minZ &&
          waypoint.z < o.maxZ,
      );
      expect(hitsObstacle).toBe(false);
    }
  });

  it("finds a path into the glass meeting room via doorway", () => {
    const start = { x: ANCHORS["desk-2"].position[0], z: ANCHORS["desk-2"].position[2] };
    const end = { x: ANCHORS["meeting-2"].position[0], z: ANCHORS["meeting-2"].position[2] };
    const path = findPath(start, end);

    expect(path.length).toBeGreaterThan(2);
    const last = path[path.length - 1];
    expect(last?.x).toBeCloseTo(end.x, 2);
    expect(last?.z).toBeCloseTo(end.z, 2);
  });
});
