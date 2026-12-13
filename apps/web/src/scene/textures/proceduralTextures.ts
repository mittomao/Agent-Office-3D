import * as THREE from "three";

const monitorTextureCache = new Map<string, THREE.CanvasTexture>();
const woodTextureCache = new Map<string, THREE.CanvasTexture>();
const fabricTextureCache = new Map<string, THREE.CanvasTexture>();
let skylineTextureCache: THREE.CanvasTexture | null = null;
let floorTextureCache: THREE.CanvasTexture | null = null;
let glassTextureCache: THREE.CanvasTexture | null = null;
const leafTextureCache = new Map<string, THREE.CanvasTexture>();
const roleSignTextureCache = new Map<string, THREE.CanvasTexture>();
const rugLabelTextureCache = new Map<string, THREE.CanvasTexture>();
let warmWoodFloorTextureCache: THREE.CanvasTexture | null = null;
let sunsetSkylineTextureCache: THREE.CanvasTexture | null = null;
let telemetryScreenTextureCache: THREE.CanvasTexture | null = null;
let analyticsScreenTextureCache: THREE.CanvasTexture | null = null;
let coffeeSignTextureCache: THREE.CanvasTexture | null = null;

export function getMonitorScreenTexture(accentColor: string, roleLabel = "CODER"): THREE.CanvasTexture {
  const key = `${accentColor}::${roleLabel}`;
  const cached = monitorTextureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#08101C";
    ctx.fillRect(0, 0, 256, 128);

    // Top window bar
    ctx.fillStyle = "#121E30";
    ctx.fillRect(0, 0, 256, 16);
    ctx.fillStyle = accentColor;
    ctx.fillRect(8, 5, 48, 6);

    if (roleLabel === "PLANNER") {
      // Kanban / Roadmap columns
      const cols = [10, 90, 170];
      const cardColors = [accentColor, "#F59E0B", "#5BD68A"];
      cols.forEach((cx, ci) => {
        ctx.fillStyle = "#0F1A2B";
        ctx.fillRect(cx, 24, 72, 94);
        ctx.fillStyle = cardColors[ci] ?? accentColor;
        ctx.fillRect(cx + 6, 30, 36, 5);
        for (let r = 0; r < 3; r += 1) {
          ctx.fillStyle = "#1E2D45";
          ctx.fillRect(cx + 6, 42 + r * 24, 60, 18);
          ctx.fillStyle = cardColors[(ci + r) % 3] ?? accentColor;
          ctx.fillRect(cx + 10, 47 + r * 24, 28, 4);
        }
      });
    } else if (roleLabel === "RESEARCH") {
      // Search bar + document cards + node graph
      ctx.fillStyle = "#16243A";
      ctx.fillRect(12, 24, 232, 16);
      ctx.fillStyle = accentColor;
      ctx.fillRect(18, 29, 80, 6);

      // Left document snippets
      for (let r = 0; r < 3; r += 1) {
        ctx.fillStyle = "#121E30";
        ctx.fillRect(12, 48 + r * 24, 128, 18);
        ctx.fillStyle = "#93C5FD";
        ctx.fillRect(18, 53 + r * 24, 72, 4);
        ctx.fillStyle = "#475569";
        ctx.fillRect(18, 60 + r * 24, 108, 3);
      }

      // Right knowledge graph
      const pts: readonly (readonly [number, number])[] = [
        [170, 64],
        [214, 54],
        [226, 94],
        [176, 102],
      ];
      ctx.strokeStyle = "rgba(96, 165, 250, 0.65)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(170, 64);
      ctx.lineTo(214, 54);
      ctx.lineTo(226, 94);
      ctx.lineTo(176, 102);
      ctx.closePath();
      ctx.stroke();
      for (const [px, py] of pts) {
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (roleLabel === "REVIEWER") {
      // Diff / PR Review split view
      ctx.fillStyle = "#0F1A2B";
      ctx.fillRect(10, 24, 112, 94);
      ctx.fillRect(132, 24, 114, 94);
      for (let r = 0; r < 6; r += 1) {
        const y = 32 + r * 14;
        ctx.fillStyle = r % 2 === 0 ? "rgba(239, 68, 68, 0.35)" : "#1E2D45";
        ctx.fillRect(16, y, 98, 8);
        ctx.fillStyle = r % 2 === 0 ? "rgba(34, 197, 94, 0.38)" : "#1E2D45";
        ctx.fillRect(138, y, 100, 8);
      }
    } else if (roleLabel === "TESTER") {
      // Browser UI & E2E QA Checklist (no source code)
      // Browser URL bar
      ctx.fillStyle = "#122136";
      ctx.fillRect(10, 22, 236, 14);
      ctx.fillStyle = accentColor;
      ctx.fillRect(16, 26, 96, 6);

      // Left: Rendered web page wireframe (Desktop + Mobile)
      ctx.fillStyle = "#0F1A2B";
      ctx.fillRect(10, 42, 114, 76);
      ctx.fillStyle = "#1E2D45";
      ctx.fillRect(16, 48, 102, 14); // hero banner
      ctx.fillStyle = accentColor;
      ctx.fillRect(22, 52, 42, 6);
      ctx.fillStyle = "#1E2D45";
      ctx.fillRect(16, 68, 48, 42); // card 1
      ctx.fillRect(70, 68, 48, 42); // card 2

      // Right: E2E QA PASS checklist
      ctx.fillStyle = "#0F1A2B";
      ctx.fillRect(132, 42, 114, 76);
      for (let r = 0; r < 4; r += 1) {
        const y = 49 + r * 17;
        ctx.fillStyle = "#4ADE80";
        ctx.fillRect(140, y, 8, 8); // green PASS box
        ctx.fillStyle = r === 0 ? accentColor : "#CBD5E1";
        ctx.fillRect(154, y + 2, 78, 4);
      }
    } else if (roleLabel === "GIÁM ĐỐC" || roleLabel === "MANAGER") {
      // Executive KPI & Bar Charts
      const kpis = [
        { x: 12, c: "#F59E0B" },
        { x: 92, c: "#4ADE80" },
        { x: 172, c: "#38BDF8" },
      ];
      for (const k of kpis) {
        ctx.fillStyle = "#121E30";
        ctx.fillRect(k.x, 24, 72, 34);
        ctx.fillStyle = k.c;
        ctx.fillRect(k.x + 8, 32, 34, 8);
        ctx.fillStyle = "#64748B";
        ctx.fillRect(k.x + 8, 46, 52, 4);
      }
      const bars = [32, 46, 28, 52, 40, 48];
      bars.forEach((bh, idx) => {
        ctx.fillStyle = idx % 2 === 0 ? "#F59E0B" : "#38BDF8";
        ctx.fillRect(20 + idx * 36, 116 - bh, 20, bh);
      });
    } else {
      // CODER: IDE Code Editor
      ctx.fillStyle = "#0E1828";
      ctx.fillRect(0, 16, 44, 112);
      ctx.fillStyle = "#1E2D45";
      for (let y = 24; y < 114; y += 12) {
        ctx.fillRect(8, y, 26, 4);
      }
      const lineColors = [accentColor, "#93C5FD", "#5BD68A", "#E2E8F0", "#F08A5D"];
      for (let row = 0; row < 9; row += 1) {
        const y = 26 + row * 10;
        const indent = (row % 3) * 12;
        const len1 = 36 + ((row * 19) % 52);
        const len2 = 24 + ((row * 29) % 44);
        ctx.fillStyle = lineColors[row % lineColors.length] ?? accentColor;
        ctx.fillRect(54 + indent, y, len1, 4);
        ctx.fillStyle = "#64748B";
        ctx.fillRect(54 + indent + len1 + 6, y, len2, 4);
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  monitorTextureCache.set(key, texture);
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

export function getWarmWoodFloorTexture(): THREE.CanvasTexture {
  if (warmWoodFloorTextureCache) return warmWoodFloorTextureCache;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#784D27";
    ctx.fillRect(0, 0, 512, 512);

    const rows = 8;
    const rowH = 512 / rows;
    const plankColors = ["#784D27", "#6E4521", "#82542D", "#663E1D", "#7C502A"];

    for (let r = 0; r < rows; r += 1) {
      const y = r * rowH;
      const offset = (r % 2) * 128;
      const cols = 3;
      const colW = 256;

      for (let c = -1; c < cols; c += 1) {
        const x = c * colW + offset;
        const color = plankColors[(r * 3 + c + 4) % plankColors.length] ?? "#B87A42";
        ctx.fillStyle = color;
        ctx.fillRect(x, y, colW, rowH);

        // Subtle wood grain lines
        ctx.strokeStyle = "rgba(88, 46, 16, 0.14)";
        ctx.lineWidth = 1.2;
        for (let g = 0; g < 6; g += 1) {
          const gy = y + 8 + g * 9;
          ctx.beginPath();
          ctx.moveTo(x + 4, gy);
          ctx.bezierCurveTo(x + colW * 0.35, gy + 2, x + colW * 0.65, gy - 2, x + colW - 4, gy);
          ctx.stroke();
        }

        // Plank seam
        ctx.strokeStyle = "rgba(72, 38, 12, 0.42)";
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, colW, rowH);
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 4.5);
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  warmWoodFloorTextureCache = texture;
  return texture;
}

export function getSunsetSkylineTexture(): THREE.CanvasTexture {
  if (sunsetSkylineTextureCache) return sunsetSkylineTextureCache;

  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Daylight-to-golden-sunset gradient (blue left -> warm amber right)
    const sky = ctx.createLinearGradient(0, 0, 768, 280);
    sky.addColorStop(0, "#4B86C4");
    sky.addColorStop(0.45, "#7FB3DE");
    sky.addColorStop(0.75, "#E8B788");
    sky.addColorStop(1, "#F6C97E");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 768, 320);

    // Warm sun glow on far right
    const sunGrad = ctx.createRadialGradient(690, 125, 12, 690, 125, 150);
    sunGrad.addColorStop(0, "rgba(255, 251, 224, 0.98)");
    sunGrad.addColorStop(0.25, "rgba(253, 224, 136, 0.75)");
    sunGrad.addColorStop(1, "rgba(253, 224, 136, 0)");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(520, 0, 248, 290);

    // Soft clouds on left
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    const clouds: readonly (readonly [number, number, number, number])[] = [
      [110, 72, 68, 22],
      [150, 62, 54, 24],
      [280, 94, 76, 20],
      [325, 84, 50, 22],
    ];
    for (const [cx, cy, rx, ry] of clouds) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // City skyline silhouettes
    const buildings = [
      { x: 10, w: 64, h: 110, c: "#1B2E47" },
      { x: 82, w: 52, h: 145, c: "#213652" },
      { x: 142, w: 76, h: 120, c: "#182940" },
      { x: 226, w: 62, h: 165, c: "#233A58" },
      { x: 296, w: 80, h: 132, c: "#1A2C44" },
      { x: 386, w: 58, h: 175, c: "#243D5C" },
      { x: 454, w: 74, h: 140, c: "#1D314B" },
      { x: 538, w: 66, h: 162, c: "#2A3E59" },
      { x: 614, w: 72, h: 128, c: "#283B54" },
      { x: 694, w: 68, h: 148, c: "#22344D" },
    ];
    for (const b of buildings) {
      const topY = 320 - b.h;
      ctx.fillStyle = b.c;
      ctx.fillRect(b.x, topY, b.w, b.h);
      for (let wy = topY + 12; wy < 306; wy += 14) {
        for (let wx = b.x + 8; wx < b.x + b.w - 10; wx += 11) {
          if ((wx * 7 + wy * 13) % 9 < 3) {
            ctx.fillStyle = "rgba(254, 240, 199, 0.45)";
            ctx.fillRect(wx, wy, 4, 6);
          }
        }
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  sunsetSkylineTextureCache = texture;
  return texture;
}

export function getTelemetryScreenTexture(): THREE.CanvasTexture {
  if (telemetryScreenTextureCache) return telemetryScreenTextureCache;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#080D16";
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 248);

    ctx.fillStyle = "#94A3B8";
    ctx.font = '600 18px "Space Grotesk", Arial, sans-serif';
    ctx.fillText("HIỆU SUẤT HỆ THỐNG • TRẠNG THÁI", 28, 44);

    ctx.fillStyle = "#4ADE80";
    ctx.font = '800 72px "Space Grotesk", Arial, sans-serif';
    ctx.fillText("81.7%", 28, 128);

    ctx.fillStyle = "#CBD5E1";
    ctx.font = '600 22px "Space Grotesk", Arial, sans-serif';
    ctx.fillText("còn lại", 248, 124);

    // Progress bar track
    ctx.fillStyle = "#1E293B";
    ctx.fillRect(28, 156, 456, 20);
    // Progress bar fill
    const barGrad = ctx.createLinearGradient(28, 0, 400, 0);
    barGrad.addColorStop(0, "#22C55E");
    barGrad.addColorStop(1, "#4ADE80");
    ctx.fillStyle = barGrad;
    ctx.fillRect(28, 156, 372, 20);

    ctx.fillStyle = "#64748B";
    ctx.font = '500 16px "Space Grotesk", Arial, sans-serif';
    ctx.fillText("Cập nhật thời gian thực • Độ trễ thấp", 28, 212);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  telemetryScreenTextureCache = texture;
  return texture;
}

export function getAnalyticsScreenTexture(): THREE.CanvasTexture {
  if (analyticsScreenTextureCache) return analyticsScreenTextureCache;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#060D1A";
    ctx.fillRect(0, 0, 512, 256);

    // Subtle grid
    ctx.strokeStyle = "rgba(59, 130, 246, 0.14)";
    ctx.lineWidth = 1;
    for (let x = 0; x < 512; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    for (let y = 0; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }

    // Left panel: network / map nodes
    const nodes: readonly [number, number][] = [
      [74, 96],
      [148, 72],
      [212, 118],
      [118, 168],
      [246, 174],
      [176, 134],
    ];
    ctx.strokeStyle = "rgba(96, 165, 250, 0.55)";
    ctx.lineWidth = 2;
    for (let i = 0; i < nodes.length - 1; i += 1) {
      const a = nodes[i];
      const b = nodes[i + 1];
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    }
    for (const [nx, ny] of nodes) {
      ctx.fillStyle = "#38BDF8";
      ctx.beginPath();
      ctx.arc(nx, ny, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Right panel: bar charts
    const bars = [
      { h: 78, c: "#3B82F6" },
      { h: 112, c: "#60A5FA" },
      { h: 64, c: "#38BDF8" },
      { h: 136, c: "#F59E0B" },
      { h: 98, c: "#4ADE80" },
      { h: 122, c: "#8B5CF6" },
    ];
    bars.forEach((b, idx) => {
      const bx = 310 + idx * 28;
      ctx.fillStyle = b.c;
      ctx.fillRect(bx, 208 - b.h, 18, b.h);
    });

    ctx.fillStyle = "#E2E8F0";
    ctx.font = '700 16px "Space Grotesk", Arial, sans-serif';
    ctx.fillText("PHÂN TÍCH & ĐIỀU PHỐI AGENT", 24, 34);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  analyticsScreenTextureCache = texture;
  return texture;
}

export function getRugLabelTexture(label: string, accentColor: string): THREE.CanvasTexture {
  const key = `${label}::${accentColor}`;
  const cached = rugLabelTextureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.clearRect(0, 0, 512, 64);
    ctx.font = '800 32px "Space Grotesk", Arial, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 8;
    ctx.fillStyle = "#F8FAFC";
    ctx.fillText(label, 256, 34, 480);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  rugLabelTextureCache.set(key, texture);
  return texture;
}

export function getCoffeeBarSignTexture(): THREE.CanvasTexture {
  if (coffeeSignTextureCache) return coffeeSignTextureCache;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#080D16";
    ctx.fillRect(0, 0, 512, 160);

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

    // Outer amber neon border
    ctx.save();
    ctx.shadowColor = "#F59E0B";
    ctx.shadowBlur = 12;
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 8;
    drawRoundedRect(10, 10, 492, 140, 26);
    ctx.stroke();
    ctx.restore();

    // Inner bright warm gold ring
    ctx.save();
    ctx.shadowColor = "#FDE68A";
    ctx.shadowBlur = 8;
    ctx.strokeStyle = "#FDE68A";
    ctx.lineWidth = 3;
    drawRoundedRect(22, 22, 468, 116, 18);
    ctx.stroke();
    ctx.restore();

    // High-contrast stroked title
    ctx.save();
    ctx.font = '800 62px "Space Grotesk", Arial, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#04070D";
    ctx.lineWidth = 8;
    ctx.strokeText("COFFEE BAR", 256, 82, 430);
    ctx.shadowColor = "#FBBF24";
    ctx.shadowBlur = 8;
    ctx.fillStyle = "#FFFBEB";
    ctx.fillText("COFFEE BAR", 256, 82, 430);
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  coffeeSignTextureCache = texture;
  return texture;
}
