export type AnchorId =
  | "desk-1"
  | "desk-2"
  | "desk-3"
  | "desk-4"
  | "desk-5"
  | "desk-6"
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
  anchorId: "desk-1" | "desk-2" | "desk-3" | "desk-4" | "desk-5" | "desk-6";
  screenColor: string;
  roleLabel: string;
}

export interface RugConfig {
  id: string;
  position: Vec3;
  size: readonly [number, number];
  color: string;
  borderColor?: string;
  label?: string;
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
  { id: "work-desk-1", anchorId: "desk-1", position: [-1.9, 0, 0.5], rotationY: 0, screenColor: "#8B5CF6", roleLabel: "PLANNER" },
  { id: "work-desk-3", anchorId: "desk-3", position: [1.4, 0, 0.5], rotationY: 0, screenColor: "#4C8DF6", roleLabel: "RESEARCH" },
  { id: "work-desk-2", anchorId: "desk-2", position: [-1.9, 0, 4.0], rotationY: 0, screenColor: "#5BD68A", roleLabel: "CODER" },
  { id: "work-desk-6", anchorId: "desk-6", position: [1.4, 0, 4.0], rotationY: 0, screenColor: "#06B6D4", roleLabel: "TESTER" },
  { id: "work-desk-4", anchorId: "desk-4", position: [6.8, 0, 0.8], rotationY: -Math.PI / 2, screenColor: "#EC4899", roleLabel: "REVIEWER" },
  { id: "work-desk-5", anchorId: "desk-5", position: [5.6, 0, -4.5], rotationY: 0, screenColor: "#F59E0B", roleLabel: "MANAGER" },
];

export const MEETING_TABLE: PlacedItem = {
  id: "meeting-table-1",
  position: [-5.4, 0, -4.8],
  rotationY: 0,
};

export const SOFA: PlacedItem = {
  id: "lounge-sofa-1",
  position: [5.2, 0, 5.9],
  rotationY: Math.PI,
};

export const SOFA_CORNER: PlacedItem = {
  id: "lounge-sofa-corner",
  position: [6.85, 0, 4.55],
  rotationY: -Math.PI / 2,
};

export const SOFA_CENTER: PlacedItem = {
  id: "lounge-sofa-center",
  position: [-5.3, 0, -0.35],
  rotationY: -Math.PI / 2,
};

export const BOOKSHELF: PlacedItem = {
  id: "lounge-bookshelf-1",
  position: [-5.4, 0, -6.45],
  rotationY: 0,
};

export const POOL_TABLE: PlacedItem = {
  id: "game-pool-table-1",
  position: [-4.8, 0, 5.0],
  rotationY: 0,
};

export const COFFEE_BAR: PlacedItem = {
  id: "pantry-coffee-bar-1",
  position: [0.3, 0, -6.2],
  rotationY: 0,
};

export const SERVER_RACK: PlacedItem = {
  id: "tech-server-rack-1",
  position: [-7.35, 0, 2.5],
  rotationY: Math.PI / 2,
};

export const OFFICE_PRINTER: PlacedItem = {
  id: "work-printer-1",
  position: [-7.3, 0, -1.95],
  rotationY: Math.PI / 2,
};

export const FILING_CABINET: PlacedItem = {
  id: "director-filing-cabinet-1",
  position: [7.15, 0, -4.5],
  rotationY: -Math.PI / 2,
};

export const FLOOR_LAMP: PlacedItem = {
  id: "lounge-floor-lamp-1",
  position: [6.85, 0, 6.0],
  rotationY: 0,
};

export const RUGS: readonly RugConfig[] = [
  { id: "rug-planner", position: [-1.9, 0.01, 0.75], size: [2.7, 2.4], color: "#141A24", borderColor: "#8B5CF6", label: "KẾ HOẠCH" },
  { id: "rug-research", position: [1.4, 0.01, 0.75], size: [2.7, 2.4], color: "#141A24", borderColor: "#4C8DF6", label: "NGHIÊN CỨU" },
  { id: "rug-coder", position: [-1.9, 0.01, 4.25], size: [2.7, 2.4], color: "#141A24", borderColor: "#5BD68A", label: "LẬP TRÌNH" },
  { id: "rug-tester", position: [1.4, 0.01, 4.25], size: [2.7, 2.4], color: "#141A24", borderColor: "#06B6D4", label: "KIỂM THỬ" },
  { id: "rug-reviewer", position: [6.55, 0.01, 0.8], size: [2.4, 2.7], color: "#141A24", borderColor: "#EC4899", label: "ĐÁNH GIÁ" },
  { id: "rug-director", position: [5.6, 0.01, -4.15], size: [3.2, 2.6], color: "#141A24", borderColor: "#F59E0B", label: "MANAGER" },
  { id: "rug-meeting", position: [-5.4, 0.01, -4.8], size: [3.8, 3.0], color: "#1B2230" },
  { id: "rug-kitchen", position: [0.3, 0.01, -5.35], size: [3.2, 2.7], color: "#94A3B8" },
];

export type PlantVariant = "fiddle" | "palm" | "snake";

export interface PlantItem extends PlacedItem {
  variant: PlantVariant;
  scale: number;
}

export const PLANTS: readonly PlantItem[] = [
  { id: "plant-meeting-1", position: [-7.1, 0, -6.2], rotationY: 0.3, variant: "fiddle", scale: 1.1 },
  { id: "plant-director-1", position: [7.1, 0, -6.1], rotationY: 0.8, variant: "palm", scale: 1.05 },
  { id: "plant-cafe-meeting-1", position: [-2.35, 0, -6.3], rotationY: 1.9, variant: "fiddle", scale: 0.95 },
];

export const CHAIRS: readonly PlacedItem[] = [
  { id: "chair-desk-1", position: [-1.9, 0, 1.38], rotationY: Math.PI },
  { id: "chair-desk-3", position: [1.4, 0, 1.38], rotationY: Math.PI },
  { id: "chair-desk-2", position: [-1.9, 0, 4.88], rotationY: Math.PI },
  { id: "chair-desk-6", position: [1.4, 0, 4.88], rotationY: Math.PI },
  { id: "chair-desk-4", position: [5.92, 0, 0.8], rotationY: Math.PI / 2 },
  { id: "chair-desk-5", position: [5.6, 0, -3.62], rotationY: Math.PI },
  { id: "chair-meeting-1", position: [-6.2, 0, -5.7], rotationY: 0 },
  { id: "chair-meeting-2", position: [-5.4, 0, -5.7], rotationY: 0 },
  { id: "chair-meeting-3", position: [-4.6, 0, -5.7], rotationY: 0 },
  { id: "chair-meeting-4", position: [-6.2, 0, -3.9], rotationY: Math.PI },
  { id: "chair-meeting-5", position: [-5.4, 0, -3.9], rotationY: Math.PI },
  { id: "chair-meeting-6", position: [-4.6, 0, -3.9], rotationY: Math.PI },
];

export const ANCHORS: Record<AnchorId, AnchorPoint> = {
  "desk-1": { id: "desk-1", position: [-1.9, 0, 1.36], rotationY: Math.PI },
  "desk-3": { id: "desk-3", position: [1.4, 0, 1.36], rotationY: Math.PI },
  "desk-2": { id: "desk-2", position: [-1.9, 0, 4.86], rotationY: Math.PI },
  "desk-6": { id: "desk-6", position: [1.4, 0, 4.86], rotationY: Math.PI },
  "desk-4": { id: "desk-4", position: [5.94, 0, 0.8], rotationY: Math.PI / 2 },
  "desk-5": { id: "desk-5", position: [5.6, 0, -3.64], rotationY: Math.PI },
  "meeting-1": { id: "meeting-1", position: [-6.2, 0, -5.68], rotationY: 0 },
  "meeting-2": { id: "meeting-2", position: [-5.4, 0, -5.68], rotationY: 0 },
  "meeting-3": { id: "meeting-3", position: [-4.6, 0, -5.68], rotationY: 0 },
  "meeting-4": { id: "meeting-4", position: [-6.2, 0, -3.92], rotationY: Math.PI },
  "meeting-5": { id: "meeting-5", position: [-5.4, 0, -3.92], rotationY: Math.PI },
  "meeting-6": { id: "meeting-6", position: [-4.6, 0, -3.92], rotationY: Math.PI },
  "lounge-1": { id: "lounge-1", position: [4.77, 0, 5.72], rotationY: Math.PI },
  "lounge-2": { id: "lounge-2", position: [5.63, 0, 5.72], rotationY: Math.PI },
};

export const WALKABLE_AREA: {
  rectangles: readonly WalkableRect[];
  obstacles: readonly ObstacleBox[];
} = {
  rectangles: [
    { id: "main-floor", minX: -7.6, maxX: 7.6, minZ: -6.6, maxZ: 6.6 },
  ],
  obstacles: [
    { id: "obs-desk-1", minX: -2.8, maxX: -1.0, minZ: 0.05, maxZ: 1.0 },
    { id: "obs-desk-3", minX: 0.5, maxX: 2.3, minZ: 0.05, maxZ: 1.0 },
    { id: "obs-desk-2", minX: -2.8, maxX: -1.0, minZ: 3.5, maxZ: 4.5 },
    { id: "obs-desk-6", minX: 0.5, maxX: 2.3, minZ: 3.5, maxZ: 4.5 },
    { id: "obs-desk-4", minX: 6.3, maxX: 7.3, minZ: -0.1, maxZ: 1.7 },
    { id: "obs-desk-5", minX: 4.7, maxX: 6.5, minZ: -5.0, maxZ: -4.0 },
    { id: "obs-meeting-table", minX: -6.4, maxX: -4.4, minZ: -5.25, maxZ: -4.35 },
    { id: "obs-sofa-center", minX: -6.9, maxX: -4.8, minZ: -1.4, maxZ: 0.7 },
    { id: "obs-sofa-corner", minX: 6.35, maxX: 7.35, minZ: 3.5, maxZ: 5.6 },
    { id: "obs-sofa", minX: 4.1, maxX: 6.3, minZ: 5.95, maxZ: 6.5 },
    { id: "obs-bookshelf", minX: -6.1, maxX: -4.7, minZ: -6.8, maxZ: -6.25 },
    { id: "obs-center-screen", minX: -7.75, maxX: -7.05, minZ: -1.55, maxZ: 0.85 },
    { id: "obs-meeting-wall-right", minX: -2.95, maxX: -2.65, minZ: -6.8, maxZ: -4.4 },
    { id: "obs-meeting-wall-front", minX: -7.8, maxX: -2.65, minZ: -2.75, maxZ: -2.45 },
    { id: "obs-director-wall-left", minX: 3.05, maxX: 3.35, minZ: -6.8, maxZ: -2.15 },
    { id: "obs-director-wall-front", minX: 4.75, maxX: 7.9, minZ: -2.35, maxZ: -2.05 },
    { id: "obs-pool-table", minX: -5.95, maxX: -3.65, minZ: 4.35, maxZ: 5.65 },
    { id: "obs-coffee-bar", minX: -1.35, maxX: 1.8, minZ: -6.6, maxZ: -4.3 },
    { id: "obs-server-rack", minX: -7.75, maxX: -6.9, minZ: 1.8, maxZ: 3.2 },
    { id: "obs-office-printer", minX: -7.75, maxX: -6.85, minZ: -2.35, maxZ: -1.55 },
    { id: "obs-filing-cabinet", minX: 6.8, maxX: 7.5, minZ: -5.1, maxZ: -3.9 },
    { id: "obs-floor-lamp", minX: 6.6, maxX: 7.1, minZ: 5.75, maxZ: 6.25 },
  ],
};
