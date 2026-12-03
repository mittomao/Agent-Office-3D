export type AnchorId =
  | "desk-1"
  | "desk-2"
  | "desk-3"
  | "desk-4"
  | "meeting-1"
  | "meeting-2"
  | "meeting-3"
  | "meeting-4"
  | "meeting-5"
  | "meeting-6"
  | "lounge-1"
  | "lounge-2";

export type Vec3 = readonly [number, number, number];

export interface PlacedItem {
  id: string;
  position: Vec3;
  rotationY: number;
}

export interface DeskConfig extends PlacedItem {
  anchorId: "desk-1" | "desk-2" | "desk-3" | "desk-4";
  screenColor: string;
}

export interface RugConfig {
  id: string;
  position: Vec3;
  size: readonly [number, number];
  color: string;
}

export interface WalkableRect {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ObstacleBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface AnchorPoint {
  id: AnchorId;
  position: Vec3;
  rotationY: number;
}

export const FLOOR_SIZE = { width: 16, depth: 14, thickness: 0.5 } as const;

export const DESKS: readonly DeskConfig[] = [
  { id: "work-desk-1", anchorId: "desk-1", position: [-0.2, 0, 1.05], rotationY: Math.PI, screenColor: "#4C8DF6" },
  { id: "work-desk-2", anchorId: "desk-2", position: [1.85, 0, 1.05], rotationY: Math.PI, screenColor: "#5BD68A" },
  { id: "work-desk-3", anchorId: "desk-3", position: [-0.2, 0, 1.98], rotationY: 0, screenColor: "#8B5CF6" },
  { id: "work-desk-4", anchorId: "desk-4", position: [1.85, 0, 1.98], rotationY: 0, screenColor: "#F08A5D" },
];

export const EXTRA_DESKS: readonly { id: string; position: Vec3; rotationY: number; screenColor: string }[] = [
  { id: "extra-desk-right-back", position: [5.1, 0, -4.4], rotationY: 0, screenColor: "#4C8DF6" },
  { id: "extra-desk-right-front", position: [5.4, 0, 3.6], rotationY: -Math.PI / 2, screenColor: "#5BD68A" },
];

export const MEETING_TABLE: PlacedItem = {
  id: "meeting-table-1",
  position: [-5.2, 0, -4.1],
  rotationY: 0,
};

export const SOFA: PlacedItem = {
  id: "lounge-sofa-1",
  position: [0.8, 0, -5.8],
  rotationY: 0,
};

export const BOOKSHELF: PlacedItem = {
  id: "lounge-bookshelf-1",
  position: [-1.5, 0, -6.2],
  rotationY: 0,
};

export const POOL_TABLE: PlacedItem = {
  id: "game-pool-table-1",
  position: [-4.7, 0, 2.5],
  rotationY: 0,
};

export const ARCADE_MACHINE: PlacedItem = {
  id: "game-arcade-1",
  position: [-7.1, 0, 0.3],
  rotationY: Math.PI / 2,
};

export const COFFEE_BAR: PlacedItem = {
  id: "pantry-coffee-bar-1",
  position: [6.7, 0, -0.5],
  rotationY: -Math.PI / 2,
};

export const RUGS: readonly RugConfig[] = [
  { id: "rug-work", position: [0.82, 0.01, 1.52], size: [5.8, 4.4], color: "#232934" },
  { id: "rug-lounge", position: [0.8, 0.01, -4.4], size: [3.6, 2.6], color: "#252C38" },
  { id: "rug-meeting", position: [-5.2, 0.01, -4.1], size: [4.2, 3.4], color: "#242A35" },
  { id: "rug-game", position: [-4.7, 0.01, 2.5], size: [3.4, 2.4], color: "#222833" },
];

export type PlantVariant = "fiddle" | "palm" | "snake";

export interface PlantItem extends PlacedItem {
  variant: PlantVariant;
  scale: number;
}

export const PLANTS: readonly PlantItem[] = [
  { id: "plant-meeting-1", position: [-7.0, 0, -6.0], rotationY: 0.3, variant: "fiddle", scale: 1.1 },
  { id: "plant-lounge-1", position: [2.7, 0, -6.0], rotationY: 2.0, variant: "fiddle", scale: 1.15 },
  { id: "plant-work-1", position: [6.8, 0, -5.8], rotationY: 0.8, variant: "palm", scale: 1.05 },
  { id: "plant-work-2", position: [6.8, 0, 5.6], rotationY: 1.7, variant: "palm", scale: 1.0 },
  { id: "plant-front-left-1", position: [-6.6, 0, 5.6], rotationY: 2.6, variant: "snake", scale: 1.05 },
];

export const CHAIRS: readonly PlacedItem[] = [
  { id: "chair-desk-1", position: [-0.2, 0, 0.15], rotationY: 0 },
  { id: "chair-desk-2", position: [1.85, 0, 0.15], rotationY: 0 },
  { id: "chair-desk-3", position: [-0.2, 0, 2.88], rotationY: Math.PI },
  { id: "chair-desk-4", position: [1.85, 0, 2.88], rotationY: Math.PI },
  { id: "chair-extra-1", position: [5.1, 0, -3.55], rotationY: Math.PI },
  { id: "chair-extra-2", position: [4.55, 0, 3.6], rotationY: Math.PI / 2 },
  { id: "chair-meeting-1", position: [-6.0, 0, -5.0], rotationY: 0 },
  { id: "chair-meeting-2", position: [-5.2, 0, -5.0], rotationY: 0 },
  { id: "chair-meeting-3", position: [-4.4, 0, -5.0], rotationY: 0 },
  { id: "chair-meeting-4", position: [-6.0, 0, -3.2], rotationY: Math.PI },
  { id: "chair-meeting-5", position: [-5.2, 0, -3.2], rotationY: Math.PI },
  { id: "chair-meeting-6", position: [-4.4, 0, -3.2], rotationY: Math.PI },
];

export const ANCHORS: Record<AnchorId, AnchorPoint> = {
  "desk-1": { id: "desk-1", position: [-0.2, 0, 0.17], rotationY: 0 },
  "desk-2": { id: "desk-2", position: [1.85, 0, 0.17], rotationY: 0 },
  "desk-3": { id: "desk-3", position: [-0.2, 0, 2.86], rotationY: Math.PI },
  "desk-4": { id: "desk-4", position: [1.85, 0, 2.86], rotationY: Math.PI },
  "meeting-1": { id: "meeting-1", position: [-6.0, 0, -4.98], rotationY: 0 },
  "meeting-2": { id: "meeting-2", position: [-5.2, 0, -4.98], rotationY: 0 },
  "meeting-3": { id: "meeting-3", position: [-4.4, 0, -4.98], rotationY: 0 },
  "meeting-4": { id: "meeting-4", position: [-6.0, 0, -3.22], rotationY: Math.PI },
  "meeting-5": { id: "meeting-5", position: [-5.2, 0, -3.22], rotationY: Math.PI },
  "meeting-6": { id: "meeting-6", position: [-4.4, 0, -3.22], rotationY: Math.PI },
  "lounge-1": { id: "lounge-1", position: [0.3, 0, -4.9], rotationY: 0 },
  "lounge-2": { id: "lounge-2", position: [1.3, 0, -4.9], rotationY: 0 },
};

export const WALKABLE_AREA: {
  rectangles: readonly WalkableRect[];
  obstacles: readonly ObstacleBox[];
} = {
  rectangles: [
    { id: "main-floor", minX: -7.6, maxX: 7.6, minZ: -6.6, maxZ: 6.6 },
  ],
  obstacles: [
    { id: "obs-desk-1", minX: -1.1, maxX: 0.7, minZ: 0.55, maxZ: 1.55 },
    { id: "obs-desk-2", minX: 0.95, maxX: 2.75, minZ: 0.55, maxZ: 1.55 },
    { id: "obs-desk-3", minX: -1.1, maxX: 0.7, minZ: 1.48, maxZ: 2.48 },
    { id: "obs-desk-4", minX: 0.95, maxX: 2.75, minZ: 1.48, maxZ: 2.48 },
    { id: "obs-extra-desk-1", minX: 4.2, maxX: 6.0, minZ: -4.9, maxZ: -3.9 },
    { id: "obs-extra-desk-2", minX: 4.9, maxX: 5.9, minZ: 2.7, maxZ: 4.5 },
    { id: "obs-meeting-table", minX: -6.4, maxX: -4.0, minZ: -4.7, maxZ: -3.5 },
    { id: "obs-sofa", minX: -0.3, maxX: 1.9, minZ: -6.35, maxZ: -5.3 },
    { id: "obs-bookshelf", minX: -2.2, maxX: -0.8, minZ: -6.55, maxZ: -5.85 },
    { id: "obs-meeting-wall-right", minX: -2.75, maxX: -2.45, minZ: -6.8, maxZ: -3.2 },
    { id: "obs-meeting-wall-front", minX: -7.8, maxX: -2.45, minZ: -1.55, maxZ: -1.25 },
    { id: "obs-pool-table", minX: -5.85, maxX: -3.55, minZ: 1.85, maxZ: 3.15 },
    { id: "obs-arcade", minX: -7.5, maxX: -6.6, minZ: -0.1, maxZ: 0.7 },
    { id: "obs-coffee-bar", minX: 6.3, maxX: 7.2, minZ: -1.25, maxZ: 0.25 },
  ],
};
