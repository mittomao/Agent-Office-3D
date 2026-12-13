import { describe, expect, it } from "vitest";
import { ANCHORS, WALKABLE_AREA, type AnchorId } from "../scene/layout";

const EXPECTED_ANCHORS: AnchorId[] = [
  "desk-1",
  "desk-2",
  "desk-3",
  "desk-4",
  "desk-5",
  "desk-6",
  "meeting-1",
  "meeting-2",
  "meeting-3",
  "meeting-4",
  "meeting-5",
  "meeting-6",
  "lounge-1",
  "lounge-2",
];

describe("office layout config", () => {
  it("defines all required named anchors", () => {
    expect(Object.keys(ANCHORS).sort()).toEqual([...EXPECTED_ANCHORS].sort());
  });

  it("places every anchor inside the walkable floor and outside obstacles", () => {
    for (const anchor of Object.values(ANCHORS)) {
      const [x, , z] = anchor.position;
      const inFloor = WALKABLE_AREA.rectangles.some(
        (r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ,
      );
      expect(inFloor).toBe(true);

      const hitsObstacle = WALKABLE_AREA.obstacles.some(
        (o) => x >= o.minX && x <= o.maxX && z >= o.minZ && z <= o.maxZ,
      );
      expect(hitsObstacle).toBe(false);
    }
  });
});
