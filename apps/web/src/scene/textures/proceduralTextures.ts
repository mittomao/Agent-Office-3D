import * as THREE from "three";

const monitorTextureCache = new Map<string, THREE.CanvasTexture>();
const woodTextureCache = new Map<string, THREE.CanvasTexture>();
const fabricTextureCache = new Map<string, THREE.CanvasTexture>();
let skylineTextureCache: THREE.CanvasTexture | null = null;
let floorTextureCache: THREE.CanvasTexture | null = null;
let glassTextureCache: THREE.CanvasTexture | null = null;
const leafTextureCache = new Map<string, THREE.CanvasTexture>();
const roleSignTextureCache = new Map<string, THREE.CanvasTexture>();

export function getMonitorScreenTexture(accentColor: string): THREE.CanvasTexture {
  const cached = monitorTextureCache.get(accentColor);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Dark IDE background
    ctx.fillStyle = "#08101C";
    ctx.fillRect(0, 0, 256, 128);

    // Sidebar explorer
    ctx.fillStyle = "#0E1828";
    ctx.fillRect(0, 0, 44, 128);
    ctx.fillStyle = "#1E2D45";
    for (let y = 14; y < 110; y += 12) {
      ctx.fillRect(8, y, 26, 4);
    }

    // Top tab bar
    ctx.fillStyle = "#121E30";
    ctx.fillRect(44, 0, 212, 14);
    ctx.fillStyle = accentColor;
    ctx.fillRect(48, 4, 42, 6);

    // Syntax-highlighted code lines
    const lineColors = [accentColor, "#93C5FD", "#5BD68A", "#E2E8F0", "#F08A5D"];
    for (let row = 0; row < 9; row += 1) {
      const y = 24 + row * 10;
      const indent = (row % 3) * 12;
      const len1 = 36 + ((row * 19) % 52);
      const len2 = 24 + ((row * 29) % 44);
      ctx.fillStyle = lineColors[row % lineColors.length] ?? accentColor;
      ctx.fillRect(54 + indent, y, len1, 4);
      ctx.fillStyle = "#64748B";
      ctx.fillRect(54 + indent + len1 + 6, y, len2, 4);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  monitorTextureCache.set(accentColor, texture);
  return texture;
}

export function getNightSkylineTexture(): THREE.CanvasTexture {
  if (skylineTextureCache) return skylineTextureCache;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, 256);
    sky.addColorStop(0, "#0A1526");
    sky.addColorStop(0.65, "#152C4E");
    sky.addColorStop(1, "#1E3A5F");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 512, 256);

    // Subtle stars
    ctx.fillStyle = "rgba(191, 219, 254, 0.55)";
    for (let i = 0; i < 36; i += 1) {
      const sx = (i * 73) % 512;
      const sy = (i * 37) % 110;
      ctx.fillRect(sx, sy, 2, 2);
    }

    // Skyscrapers + lit windows
    const buildings = [
      { x: 12, w: 54, h: 140 },
      { x: 74, w: 68, h: 178 },
      { x: 152, w: 48, h: 125 },
      { x: 208, w: 74, h: 196 },
      { x: 292, w: 58, h: 150 },
      { x: 358, w: 66, h: 184 },
      { x: 432, w: 68, h: 138 },
    ];

    for (const b of buildings) {
      const topY = 256 - b.h;
      ctx.fillStyle = "#0B1628";
      ctx.fillRect(b.x, topY, b.w, b.h);

      for (let wy = topY + 12; wy < 244; wy += 12) {
        for (let wx = b.x + 8; wx < b.x + b.w - 10; wx += 10) {
          const hash = (wx * 13 + wy * 7) % 11;
          if (hash < 4) {
            ctx.fillStyle = hash === 0 ? "#93C5FD" : "#4C8DF6";
            ctx.fillRect(wx, wy, 4, 5);
          }
        }
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  skylineTextureCache = texture;
  return texture;
}

export function getFloorTileTexture(): THREE.CanvasTexture {
  if (floorTextureCache) return floorTextureCache;

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#2A303B";
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = "rgba(15, 20, 27, 0.35)";
    ctx.lineWidth = 2;
    const step = 64;
    for (let i = 0; i <= 256; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 5);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  floorTextureCache = texture;
  return texture;
}

export function getWoodTexture(baseHex = "#8B6F56"): THREE.CanvasTexture {
  const cached = woodTextureCache.get(baseHex);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 42; i += 1) {
      const y = (i * 6.1) % 256;
      ctx.strokeStyle = i % 2 === 0 ? "rgba(25, 15, 8, 0.14)" : "rgba(255, 230, 200, 0.08)";
      ctx.lineWidth = 1 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(85, y + ((i % 5) - 2) * 2, 170, y - ((i % 4) - 1.5) * 2, 256, y);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  woodTextureCache.set(baseHex, texture);
  return texture;
}

export function getFabricTexture(baseHex = "#4A8362"): THREE.CanvasTexture {
  const cached = fabricTextureCache.get(baseHex);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 128);

    ctx.fillStyle = "rgba(0, 0, 0, 0.08)";
    for (let y = 0; y < 128; y += 4) {
      ctx.fillRect(0, y, 128, 1);
    }
    ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
    for (let x = 0; x < 128; x += 4) {
      ctx.fillRect(x, 0, 1, 128);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  fabricTextureCache.set(baseHex, texture);
  return texture;
}

export function getGlassReflectionTexture(): THREE.CanvasTexture {
  if (glassTextureCache) return glassTextureCache;

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "rgba(120, 175, 245, 0.14)";
    ctx.fillRect(0, 0, 256, 256);

    // Subtle diagonal architectural glass sheen streaks
    const sheen = ctx.createLinearGradient(0, 0, 256, 256);
    sheen.addColorStop(0.0, "rgba(200, 230, 255, 0.0)");
    sheen.addColorStop(0.32, "rgba(200, 230, 255, 0.22)");
    sheen.addColorStop(0.42, "rgba(200, 230, 255, 0.04)");
    sheen.addColorStop(0.68, "rgba(200, 230, 255, 0.16)");
    sheen.addColorStop(1.0, "rgba(200, 230, 255, 0.0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle top/bottom edge highlight
    ctx.fillStyle = "rgba(191, 219, 254, 0.25)";
    ctx.fillRect(0, 0, 256, 4);
    ctx.fillRect(0, 252, 256, 4);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  glassTextureCache = texture;
  return texture;
}

export function getLeafTexture(baseHex = "#2D6A4A"): THREE.CanvasTexture {
  const cached = leafTextureCache.get(baseHex);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 256, 0, 0);
    grad.addColorStop(0, "#1C4730");
    grad.addColorStop(0.5, baseHex);
    grad.addColorStop(1, "#448E66");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 256);

    // Central midrib vein
    ctx.strokeStyle = "rgba(180, 230, 195, 0.35)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(64, 256);
    ctx.lineTo(64, 14);
    ctx.stroke();

    // Diagonal lateral veins
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "rgba(170, 225, 190, 0.24)";
    for (let y = 40; y < 236; y += 22) {
      ctx.beginPath();
      ctx.moveTo(64, y);
      ctx.quadraticCurveTo(36, y - 10, 14, y - 22);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(64, y);
      ctx.quadraticCurveTo(92, y - 10, 114, y - 22);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  leafTextureCache.set(baseHex, texture);
  return texture;
}

export function getRoleSignTexture(label: string, accentColor: string): THREE.CanvasTexture {
  const key = `${label}::${accentColor}`;
  const cached = roleSignTextureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 224;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#080D16";
    ctx.fillRect(0, 0, 512, 224);

    const drawRoundedRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };

    // Outer neon border in role accent color
    ctx.save();
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 10;
    drawRoundedRect(12, 12, 488, 200, 34);
    ctx.stroke();
    ctx.restore();

    // Inner bright cyan-blue neon ring
    ctx.save();
    ctx.shadowColor = "#60A5FA";
    ctx.shadowBlur = 8;
    ctx.strokeStyle = "#93C5FD";
    ctx.lineWidth = 4;
    drawRoundedRect(28, 28, 456, 168, 24);
    ctx.stroke();
    ctx.restore();

    // High-contrast crisp role title text
    ctx.save();
    ctx.font = '800 84px "Space Grotesk", Arial, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#04070D";
    ctx.lineWidth = 10;
    ctx.strokeText(label, 256, 114, 420);
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 6;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(label, 256, 114, 420);
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  roleSignTextureCache.set(key, texture);
  return texture;
}
