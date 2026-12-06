(() => {
  'use strict';

  const COLS = 92;
  const ROWS = 46;
  const FPS = 30;
  const FRAME_MS = 1000 / FPS;
  const TAU = Math.PI * 2;

  const RAMP_DEFAULT = " .,:;-=+*<>\\/|()[]{}?cxvunoe08Q$#%W@";
  const RAMP_PINE = " .,:;-~^*+vx&%#W@";
  const RAMP_WOOD = " .:-=+*#%@08Q$";
  const RAMP_GLASS = " .'`:-/\\|_";

  // Seeded PRNG (mulberry32) for deterministic, repeatable point clouds
  function createRng(seed) {
    let s = seed >>> 0;
    return () => {
      s += 0x6d2b79f5;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function escapeHtmlChar(ch) {
    if (ch === '<') return '&lt;';
    if (ch === '>') return '&gt;';
    if (ch === '&') return '&amp;';
    return ch;
  }

  // Theme state (synced with <meta name="color-scheme"> and localStorage)
  const THEME_STORAGE_KEY = 'color-scheme';
  const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
  const darkSchemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
  let isLightMode = false;

  // Quantize RGB to 5-bit per channel and format as #rrggbb
  const HEX_CACHE = new Map();
  function packColor(r, g, b) {
    let rr = r;
    let gg = g;
    let bb = b;

    if (isLightMode) {
      const maxC = Math.max(rr, gg, bb);
      const minC = Math.min(rr, gg, bb);
      const luma = 0.299 * rr + 0.587 * gg + 0.114 * bb;
      if (maxC - minC < 32) {
        // Adapt light neutrals (snow, stars, eye highlights, dots) to crisp slate ink
        const scale = luma > 120 ? (245 - luma * 0.78) / Math.max(luma, 1) : 0.72;
        rr = clamp(rr * scale, 24, 148);
        gg = clamp(gg * scale, 28, 156);
        bb = clamp(bb * scale, 36, 172);
      } else if (luma > 132) {
        // Darken bright saturated hues so they stay vivid on light paper background
        const scale = 132 / luma;
        rr = clamp(rr * scale, 0, 220);
        gg = clamp(gg * scale, 0, 210);
        bb = clamp(bb * scale, 0, 225);
      }
    }

    const rq = clamp(Math.round(rr / 8) * 8, 0, 255);
    const gq = clamp(Math.round(gg / 8) * 8, 0, 255);
    const bq = clamp(Math.round(bb / 8) * 8, 0, 255);
    return (rq << 16) | (gq << 8) | bq;
  }

  function colorToHex(packed) {
    let hex = HEX_CACHE.get(packed);
    if (!hex) {
      hex = '#' + packed.toString(16).padStart(6, '0');
      HEX_CACHE.set(packed, hex);
    }
    return hex;
  }

  // Dynamic point cloud builder that compacts into TypedArrays
  class PointCloudBuilder {
    constructor() {
      this.px = [];
      this.py = [];
      this.pz = [];
      this.nx = [];
      this.ny = [];
      this.nz = [];
      this.r = [];
      this.g = [];
      this.b = [];
      this.mat = []; // 0=default, 1=pine, 2=wood, 3=glass, 4=emissive, 5=pupil, 6=beak/flat
      this.phase = [];
    }

    add(x, y, z, nx, ny, nz, r, g, b, mat = 0, phase = 0) {
      const len = Math.hypot(nx, ny, nz) || 1;
      this.px.push(x);
      this.py.push(y);
      this.pz.push(z);
      this.nx.push(nx / len);
      this.ny.push(ny / len);
      this.nz.push(nz / len);
      this.r.push(r);
      this.g.push(g);
      this.b.push(b);
      this.mat.push(mat);
      this.phase.push(phase);
    }

    build() {
      return {
        count: this.px.length,
        px: Float32Array.from(this.px),
        py: Float32Array.from(this.py),
        pz: Float32Array.from(this.pz),
        nx: Float32Array.from(this.nx),
        ny: Float32Array.from(this.ny),
        nz: Float32Array.from(this.nz),
        r: Uint8Array.from(this.r),
        g: Uint8Array.from(this.g),
        b: Uint8Array.from(this.b),
        mat: Uint8Array.from(this.mat),
        phase: Float32Array.from(this.phase),
      };
    }
  }

  // =========================================================================
  // Scene 1: Duo Owl (3D rotating owl with blinking eyes & floating badges)
  // =========================================================================
  function buildOwlScene() {
    const rng = createRng(104729);
    const b = new PointCloudBuilder();

    // 1. Plump owl body + head + ear tufts
    const ySteps = 112;
    const tSteps = 156;
    for (let iy = 0; iy <= ySteps; iy++) {
      const u = iy / ySteps; // 0 = bottom, 1 = top
      const y = -1.05 + u * 2.15;
      // Smooth pear/owl profile
      const baseR = Math.sin(clamp(u, 0.01, 0.99) * Math.PI);
      const plump = 0.88 + 0.16 * Math.sin(u * Math.PI * 1.45);
      const rx = 0.94 * Math.pow(baseR, 0.62) * plump;
      const rz = 0.78 * Math.pow(baseR, 0.65) * plump;

      for (let it = 0; it < tSteps; it++) {
        const theta = (it / tSteps) * TAU;
        const ct = Math.cos(theta);
        const st = Math.sin(theta);

        // Ear tufts near the top sides
        let earLift = 0;
        if (u > 0.72) {
          const earBand = (u - 0.72) / 0.28;
          const leftEar = Math.exp(-Math.pow((theta - 2.35) / 0.34, 2));
          const rightEar = Math.exp(-Math.pow((theta - 0.79) / 0.34, 2));
          earLift = 0.26 * Math.sin(earBand * Math.PI) * (leftEar + rightEar);
        }

        const x = rx * ct;
        const z = rz * st;
        const yy = y + earLift;

        // Skip body points right behind the eye sockets so eyes read cleanly
        const isFront = z > 0.25;
        const eyeLeftDist = Math.hypot(x + 0.34, yy - 0.34);
        const eyeRightDist = Math.hypot(x - 0.34, yy - 0.34);
        if (isFront && (eyeLeftDist < 0.27 || eyeRightDist < 0.27)) continue;

        // Color regions: lighter belly patch on front lower torso, brighter head, deeper back
        let cr = 68;
        let cg = 205;
        let cb = 48;

        const onBelly = isFront && yy < 0.05 && yy > -0.78 && Math.abs(x) < 0.52;
        if (onBelly) {
          // Subtle scalloped feather pattern on belly
          const wave = Math.sin(x * 11) * Math.sin(yy * 14);
          if (wave > -0.15) {
            cr = 138;
            cg = 232;
            cb = 58;
          }
        } else if (z < -0.1) {
          cr = 42;
          cg = 165;
          cb = 42;
        }

        const nx = ct / (rx || 1);
        const nz = st / (rz || 1);
        const ny = (u - 0.5) * 1.1;
        b.add(x, yy, z, nx, ny, nz, cr, cg, cb, 0, 0);
      }
    }

    // 2. Sculpted side wings
    for (const side of [-1, 1]) {
      for (let i = 0; i < 820; i++) {
        const u = rng();
        const v = rng();
        const wy = -0.62 + u * 0.92;
        const wSpan = Math.sin(u * Math.PI);
        const wz = (v - 0.5) * 0.72 * wSpan - 0.05;
        const wx = side * (0.86 + 0.22 * wSpan * Math.sin(v * Math.PI));
        b.add(wx, wy, wz, side * 0.9, -0.1, wz * 0.5, 48, 178, 38, 0, 0);
      }
    }

    // 3. White eye sockets (front face)
    for (const side of [-1, 1]) {
      const exCenter = side * 0.34;
      const eyCenter = 0.34;
      for (let ir = 0; ir <= 18; ir++) {
        const rad = (ir / 18) * 0.275;
        const segs = Math.max(10, Math.round(rad * 110));
        for (let is = 0; is < segs; is++) {
          const a = (is / segs) * TAU;
          const dx = Math.cos(a) * rad;
          const dy = Math.sin(a) * rad;
          const x = exCenter + dx;
          const y = eyCenter + dy;
          const dome = Math.sqrt(Math.max(0, 0.28 * 0.28 - rad * rad)) * 0.32;
          const z = 0.68 + dome;

          // Pupil region (mat = 5 so animation can blink/wink it)
          const pDist = Math.hypot(dx - side * -0.02, dy + 0.01);
          const isHighlight = Math.hypot(dx - 0.05, dy - 0.06) < 0.045;
          if (isHighlight) {
            b.add(x, y, z + 0.02, dx, dy, 1, 255, 255, 255, 4, side);
          } else if (pDist < 0.115) {
            b.add(x, y, z + 0.01, dx, dy, 1, 24, 30, 38, 5, side);
          } else {
            b.add(x, y, z, dx * 0.5, dy * 0.5, 1, 238, 246, 255, 4, side);
          }
        }
      }

      // Expressive raised brows above each eye
      for (let ib = 0; ib < 28; ib++) {
        const u = ib / 27;
        const bx = exCenter + (u - 0.5) * 0.46;
        const by = eyCenter + 0.29 + 0.05 * Math.sin(u * Math.PI);
        b.add(bx, by, 0.72, 0, 0.3, 1, 28, 125, 32, 0, 0);
      }
    }

    // 4. Orange protruding beak
    for (let iu = 0; iu <= 24; iu++) {
      const u = iu / 24;
      const rad = (1 - u) * 0.16;
      const segs = Math.max(8, Math.round(rad * 96));
      for (let is = 0; is < segs; is++) {
        const a = (is / segs) * TAU;
        const x = Math.cos(a) * rad * 1.15;
        const y = 0.06 + Math.sin(a) * rad * 0.8 - u * 0.1;
        const z = 0.74 + u * 0.24;
        b.add(x, y, z, Math.cos(a) * 0.5, Math.sin(a) * 0.4, 0.8, 255, 168, 24, 6, 0);
      }
    }

    // 5. Orange owl feet
    for (const side of [-1, 1]) {
      for (let i = 0; i < 460; i++) {
        const a = rng() * TAU;
        const r = Math.sqrt(rng());
        const fx = side * 0.34 + Math.cos(a) * 0.25 * r;
        const fz = 0.12 + Math.sin(a) * 0.28 * r;
        const fy = -1.12 + (rng() - 0.5) * 0.12;
        b.add(fx, fy, fz, 0, 0.5, 0.85, 245, 138, 28, 6, 0);
      }
    }

    const cloud = b.build();

    // 7 floating mini ASCII badges/flags orbiting the owl
    const badges = [
      { angle: 0.4, radius: 1.95, y: 0.95, speed: 0.42, colors: [[255, 107, 107], [255, 212, 59], [77, 171, 247]] },
      { angle: 1.35, radius: 2.05, y: -0.25, speed: 0.36, colors: [[77, 171, 247], [248, 250, 252], [255, 107, 107]] },
      { angle: 2.25, radius: 1.85, y: 0.45, speed: 0.48, colors: [[255, 212, 59], [74, 222, 128], [56, 189, 248]] },
      { angle: 3.15, radius: 2.1, y: -0.7, speed: 0.32, colors: [[244, 114, 182], [251, 146, 60], [253, 224, 71]] },
      { angle: 4.1, radius: 1.9, y: 1.1, speed: 0.45, colors: [[255, 92, 92], [255, 255, 255], [255, 92, 92]] },
      { angle: 5.05, radius: 2.0, y: 0.15, speed: 0.38, colors: [[56, 189, 248], [253, 224, 71], [74, 222, 128]] },
      { angle: 5.8, radius: 1.88, y: -0.95, speed: 0.41, colors: [[251, 146, 60], [248, 113, 113], [253, 224, 71]] },
    ];

    return {
      id: 'owl',
      name: 'Duo Owl',
      filename: 'duo_owl.js',
      rotSpeed: 0.42,
      cloud,
      badges,
      cameraZ: 4.35,
      scale: 56,
      tiltX: 0.08,
      extraLabel: () => `hearts & flags ${badges.length}`,
      renderBackground() {},
      renderForeground(t, rotY, ctx) {
        // Draw floating colorful mini badges in 3D space
        const pattern = ['0Q80B8$', 'B&$%0Q8', '8$B#$&0'];
        for (let i = 0; i < badges.length; i++) {
          const bd = badges[i];
          const a = bd.angle + t * bd.speed + rotY * 0.35;
          const bx = Math.cos(a) * bd.radius;
          const bz = Math.sin(a) * bd.radius;
          const by = bd.y + Math.sin(t * 1.9 + i * 1.3) * 0.14;
          const depth = this.cameraZ - bz;
          if (depth <= 0.5) continue;
          const invZ = 1 / depth;
          const sx = Math.round(COLS * 0.5 + bx * invZ * this.scale * 1.92);
          const sy = Math.round(ROWS * 0.5 - by * invZ * this.scale);
          for (let r = 0; r < pattern.length; r++) {
            const rowStr = pattern[r];
            const colRgb = bd.colors[r % bd.colors.length];
            const packed = packColor(colRgb[0], colRgb[1], colRgb[2]);
            for (let c = 0; c < rowStr.length; c++) {
              const gx = sx + c - 3;
              const gy = sy + r - 1;
              if (gx < 0 || gx >= COLS || gy < 0 || gy >= ROWS) continue;
              const idx = gy * COLS + gx;
              if (invZ > ctx.zbuf[idx]) {
                ctx.zbuf[idx] = invZ;
                ctx.chars[idx] = rowStr.charCodeAt(c);
                ctx.colors[idx] = packed;
              }
            }
          }
        }
      },
      shadePoint(i, t, lum, ctx) {
        const mat = cloud.mat[i];
        let r = cloud.r[i];
        let g = cloud.g[i];
        let bl = cloud.b[i];

        // Periodic blink / wink every ~4.5 seconds
        const blinkCycle = t % 4.6;
        const isWinking = blinkCycle > 4.25 && blinkCycle < 4.52;
        if ((mat === 4 || mat === 5) && isWinking && cloud.phase[i] > 0) {
          // Right eye closes to green eyelid
          r = 56;
          g = 192;
          bl = 44;
          return { r: r * lum, g: g * lum, b: bl * lum, ramp: RAMP_DEFAULT, lum };
        }

        if (mat === 4) {
          const boost = 0.65 + 0.35 * lum;
          return { r: r * boost, g: g * boost, b: bl * boost, ramp: RAMP_DEFAULT, lum: clamp(lum + 0.3, 0, 1) };
        }
        if (mat === 5) {
          return { r: 22, g: 28, b: 36, ramp: RAMP_DEFAULT, lum: 0.25 };
        }
        if (mat === 6) {
          const boost = 0.45 + 0.65 * lum;
          return { r: r * boost, g: g * boost, b: bl * boost, ramp: RAMP_DEFAULT, lum: clamp(lum + 0.15, 0, 1) };
        }
        const shade = 0.28 + 0.78 * lum;
        return { r: r * shade, g: g * shade, b: bl * shade, ramp: RAMP_DEFAULT, lum };
      },
    };
  }

  // =========================================================================
  // Scene 2: Christmas Tree (3D rotating pine tree, garland, baubles & snow)
  // =========================================================================
  function buildTreeScene() {
    const rng = createRng(20251225);
    const b = new PointCloudBuilder();

    const Y0 = -1.08;
    const Y1 = 1.28;
    const envelope = (y) => {
      const u = clamp((y - Y0) / (Y1 - Y0), 0, 1);
      // 5 subtle pine bough tiers
      const tierWave = 1 + 0.11 * Math.sin(u * Math.PI * 10);
      return Math.pow(1 - u, 0.88) * 1.18 * tierWave;
    };

    // 1. Pine needles across the conical tiers
    for (let i = 0; i < 11000; i++) {
      const u = Math.pow(rng(), 0.76);
      const y = Y0 + u * (Y1 - Y0);
      const maxR = envelope(y);
      const shell = 0.45 + 0.55 * Math.pow(rng(), 0.38);
      const rad = maxR * shell;
      const a = rng() * TAU;
      const jitter = (rng() - 0.5) * 0.05;
      const x = Math.cos(a) * rad + jitter;
      const z = Math.sin(a) * rad + jitter;

      // Rich evergreen variation
      const greenShift = rng();
      const cr = 24 + greenShift * 36;
      const cg = 135 + greenShift * 88;
      const cb = 54 + greenShift * 38;
      b.add(x, y, z, Math.cos(a), 0.35, Math.sin(a), cr, cg, cb, 1, rng() * TAU);
    }

    // 2. Wooden trunk
    for (let i = 0; i < 240; i++) {
      const y = Y0 - 0.24 + rng() * 0.28;
      const a = rng() * TAU;
      const rad = 0.16 + rng() * 0.04;
      b.add(Math.cos(a) * rad, y, Math.sin(a) * rad, Math.cos(a), 0, Math.sin(a), 146, 86, 44, 2, 0);
    }

    // 3. Spiraling golden tinsel garland (inspired by screenshot's christmas_tree.py)
    const turns = 4.3;
    const garlandSteps = 440;
    for (let k = 0; k < garlandSteps; k++) {
      const u = k / (garlandSteps - 1);
      const yg = Y0 + 0.06 + u * (Y1 - Y0 - 0.18);
      const ag = TAU * turns * u + 0.9;
      const swag = -0.055 * Math.abs(Math.sin(ag * 2.5));
      const rg = envelope(yg) + 0.05;
      for (let s = 0; s < 3; s++) {
        const jx = (rng() - 0.5) * 0.035;
        const jy = (rng() - 0.5) * 0.035;
        const jz = (rng() - 0.5) * 0.035;
        b.add(
          Math.cos(ag) * rg + jx,
          yg + swag + jy,
          Math.sin(ag) * rg + jz,
          Math.cos(ag),
          0.3,
          Math.sin(ag),
          250,
          196,
          48,
          4,
          rng() * TAU
        );
      }
    }

    // 4. 34 spherical baubles (red, gold, silver) via golden-angle placement
    const baubleCount = 34;
    for (let k = 0; k < baubleCount; k++) {
      const u = (k + rng() * 0.7) / baubleCount;
      const cy = Y0 + 0.1 + u * (Y1 - Y0 - 0.34);
      const a = k * 2.39996 + rng() * 0.35;
      const cr = envelope(cy) + 0.03;
      const cx = Math.cos(a) * cr;
      const cz = Math.sin(a) * cr;
      const rad = 0.068 + 0.025 * (1 - u);
      const colChoice = k % 3;
      const rgb =
        colChoice === 0
          ? [248, 78, 92] // red
          : colChoice === 1
            ? [251, 191, 36] // gold
            : [226, 232, 240]; // silver
      const ph = rng() * TAU;

      // Mini Fibonacci sphere per bauble
      const pts = 26;
      for (let p = 0; p < pts; p++) {
        const py = 1 - (2 * (p + 0.5)) / pts;
        const pr = Math.sqrt(Math.max(0, 1 - py * py));
        const pa = p * 2.39996;
        const nx = Math.cos(pa) * pr;
        const nz = Math.sin(pa) * pr;
        b.add(cx + nx * rad, cy + py * rad, cz + nz * rad, nx, py, nz, rgb[0], rgb[1], rgb[2], 4, ph);
      }
    }

    // 5. Glowing star topper
    for (let i = 0; i < 90; i++) {
      const a = rng() * TAU;
      const r = (i % 2 === 0 ? 0.14 : 0.06) * Math.sqrt(rng());
      const sx = Math.cos(a) * r;
      const sy = Y1 + 0.12 + Math.sin(a) * r;
      const sz = (rng() - 0.5) * 0.06;
      b.add(sx, sy, sz, 0, 0.2, 1, 255, 232, 102, 4, rng() * TAU);
    }

    // Pre-generate background stars & snow
    const stars = [];
    for (let i = 0; i < 120; i++) {
      stars.push({
        x: Math.floor(rng() * COLS),
        y: Math.floor(rng() * ROWS),
        ch: rng() > 0.65 ? '+' : rng() > 0.35 ? '.' : '*',
        phase: rng() * TAU,
        speed: 1.2 + rng() * 2.4,
      });
    }

    return {
      id: 'tree',
      name: 'Christmas Tree',
      filename: 'christmas_tree.js',
      rotSpeed: 0.38,
      cloud: b.build(),
      cameraZ: 4.5,
      scale: 56,
      tiltX: 0.1,
      extraLabel: (t) => {
        const lit = Math.round(baubleCount * (0.65 + 0.35 * Math.sin(t * 1.4)));
        return `lights ${lit}`;
      },
      renderBackground(t, ctx) {
        // Dotted perspective ground plane in lower half (like screenshot 2)
        const horizon = Math.floor(ROWS * 0.52);
        const groundCol = packColor(100, 118, 148);
        for (let gy = horizon; gy < ROWS; gy++) {
          const stepX = gy % 2 === 0 ? 3 : 4;
          const offset = (gy * 2 + Math.floor(t * 2)) % stepX;
          for (let gx = offset; gx < COLS; gx += stepX) {
            if ((gx + gy) % 2 === 0) {
              const idx = gy * COLS + gx;
              ctx.chars[idx] = 46; // '.'
              ctx.colors[idx] = groundCol;
            }
          }
        }
        // Twinkling stars & gentle drifting snow
        for (let i = 0; i < stars.length; i++) {
          const st = stars[i];
          const gx = st.x;
          const gy = (st.y + Math.floor(t * (st.ch === '.' ? 1.8 : 0.4))) % ROWS;
          const idx = gy * COLS + gx;
          const tw = 0.45 + 0.55 * Math.sin(t * st.speed + st.phase);
          const v = Math.round(110 + tw * 135);
          ctx.chars[idx] = st.ch.charCodeAt(0);
          ctx.colors[idx] = packColor(v, v + 8, Math.min(255, v + 24));
        }
      },
      renderForeground() {},
      shadePoint(i, t, lum) {
        const mat = this.cloud.mat[i];
        const r = this.cloud.r[i];
        const g = this.cloud.g[i];
        const bl = this.cloud.b[i];
        if (mat === 4) {
          const twinkle = 0.72 + 0.28 * Math.sin(t * 4.2 + this.cloud.phase[i]);
          const boost = (0.58 + 0.42 * lum) * twinkle;
          return {
            r: clamp(r * boost * 1.15, 0, 255),
            g: clamp(g * boost * 1.15, 0, 255),
            b: clamp(bl * boost * 1.15, 0, 255),
            ramp: RAMP_PINE,
            lum: clamp(lum + 0.35 * twinkle, 0, 1),
          };
        }
        if (mat === 2) {
          const s = 0.35 + 0.65 * lum;
          return { r: r * s, g: g * s, b: bl * s, ramp: RAMP_WOOD, lum };
        }
        const s = 0.3 + 0.75 * lum;
        return { r: r * s, g: g * s, b: bl * s, ramp: RAMP_PINE, lum };
      },
    };
  }

  // =========================================================================
  // Scene 3: Snow Globe (icy-blue glass dome, glowing log cabin, snow & base)
  // =========================================================================
  function buildGlobeScene() {
    const rng = createRng(99371);
    const b = new PointCloudBuilder();

    const domeCenterY = 0.22;
    const domeR = 1.16;

    // 1. Translucent icy-blue glass dome (mat = 3 => Fresnel rim-only visibility!)
    const domePts = 6400;
    for (let i = 0; i < domePts; i++) {
      const py = 1 - (2 * (i + 0.5)) / domePts;
      if (py < -0.78) continue; // base meets pedestal
      const pr = Math.sqrt(Math.max(0, 1 - py * py));
      const a = i * 2.39996;
      const nx = Math.cos(a) * pr;
      const nz = Math.sin(a) * pr;
      b.add(
        nx * domeR,
        domeCenterY + py * domeR,
        nz * domeR,
        nx,
        py,
        nz,
        130,
        196,
        255,
        3,
        0
      );
    }

    // 2. Cozy 3D log cabin inside the dome
    const cabW = 0.66;
    const cabD = 0.5;
    const cabBaseY = -0.34;
    const cabWallH = 0.44;

    // Cabin walls (stacked horizontal logs)
    const logLayers = 15;
    for (let layer = 0; layer < logLayers; layer++) {
      const ly = cabBaseY + (layer / (logLayers - 1)) * cabWallH;
      const addWall = (x0, z0, x1, z1, nx, nz, isFrontOrBack) => {
        const steps = 48;
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const x = x0 + (x1 - x0) * u;
          const z = z0 + (z1 - z0) * u;
          // Warm glowing windows on front/back/sides
          const inWin =
            layer >= 4 &&
            layer <= 10 &&
            ((isFrontOrBack && (Math.abs(u - 0.28) < 0.1 || Math.abs(u - 0.72) < 0.1)) ||
              (!isFrontOrBack && Math.abs(u - 0.5) < 0.14));
          const inDoor = isFrontOrBack && z > 0 && layer <= 10 && Math.abs(u - 0.5) < 0.08;
          if (inWin) {
            b.add(x, ly, z, nx, 0, nz, 255, 224, 102, 4, rng() * TAU);
          } else if (inDoor) {
            b.add(x, ly, z, nx, 0, nz, 120, 62, 24, 2, 0);
          } else {
            const shade = layer % 2 === 0 ? 1 : 0.86;
            b.add(x, ly, z, nx, 0, nz, 218 * shade, 140 * shade, 54 * shade, 2, 0);
          }
        }
      };

      addWall(-cabW, cabD, cabW, cabD, 0, 1, true);
      addWall(cabW, -cabD, -cabW, -cabD, 0, -1, true);
      addWall(cabW, cabD, cabW, -cabD, 1, 0, false);
      addWall(-cabW, -cabD, -cabW, cabD, -1, 0, false);
    }

    // Pitched snow-dusted roof
    const roofPeakY = cabBaseY + cabWallH + 0.32;
    for (let ix = 0; ix <= 44; ix++) {
      const x = -cabW - 0.08 + (ix / 44) * (cabW * 2 + 0.16);
      for (let is = 0; is <= 22; is++) {
        const u = is / 22; // 0 = ridge, 1 = eave
        const ry = roofPeakY - u * 0.36;
        const rz = u * (cabD + 0.1);
        b.add(x, ry, rz, 0, 0.75, 0.65, 232, 240, 252, 4, 0);
        b.add(x, ry, -rz, 0, 0.75, -0.65, 232, 240, 252, 4, 0);
      }
    }

    // Snowy ground mound inside the globe
    for (let i = 0; i < 1400; i++) {
      const a = rng() * TAU;
      const r = Math.sqrt(rng()) * 0.94;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = cabBaseY - 0.04 - (r * r) * 0.24;
      b.add(x, y, z, x * 0.2, 1, z * 0.2, 206, 224, 245, 0, 0);
    }

    // 3. Carved wooden pedestal base (below the dome)
    const baseLayers = 34;
    for (let iy = 0; iy < baseLayers; iy++) {
      const u = iy / (baseLayers - 1); // 0 = bottom, 1 = top lip
      const y = -1.32 + u * 0.62;
      // Subtle concave waist with flared top/bottom rims
      const rad = 0.86 + 0.14 * Math.cos(u * Math.PI * 2) * 0.55 + (1 - u) * 0.08;
      const segs = 112;
      for (let is = 0; is < segs; is++) {
        const a = (is / segs) * TAU;
        const x = Math.cos(a) * rad;
        const z = Math.sin(a) * rad;
        const isPlaque = u > 0.32 && u < 0.66 && z > 0 && Math.abs(x) < 0.34;
        if (isPlaque) {
          b.add(x, y, z, Math.cos(a), 0, Math.sin(a), 245, 198, 92, 4, 0);
        } else {
          const grain = 0.86 + 0.14 * Math.sin(y * 28 + a * 3);
          b.add(
            x,
            y,
            z,
            Math.cos(a),
            0.1,
            Math.sin(a),
            196 * grain,
            120 * grain,
            48 * grain,
            2,
            0
          );
        }
      }
    }

    // Swirling 3D snowflakes inside the globe
    const flakes = [];
    for (let i = 0; i < 220; i++) {
      const r = Math.cbrt(rng()) * (domeR - 0.08);
      const theta = rng() * TAU;
      const phi = Math.acos(2 * rng() - 1);
      flakes.push({
        x: r * Math.sin(phi) * Math.cos(theta),
        y: r * Math.cos(phi),
        z: r * Math.sin(phi) * Math.sin(theta),
        speed: 0.25 + rng() * 0.35,
        swirl: 0.4 + rng() * 0.7,
        ch: rng() > 0.5 ? '*' : '+',
      });
    }

    // Background stars
    const bgStars = [];
    for (let i = 0; i < 95; i++) {
      bgStars.push({
        x: Math.floor(rng() * COLS),
        y: Math.floor(rng() * ROWS),
        ch: rng() > 0.6 ? '+' : '.',
        phase: rng() * TAU,
      });
    }

    return {
      id: 'globe',
      name: 'Snow Globe',
      filename: 'snow_globe.js',
      rotSpeed: 0.34,
      cloud: b.build(),
      cameraZ: 4.55,
      scale: 52,
      tiltX: 0.14,
      extraLabel: () => `snowflakes ${flakes.length}`,
      renderBackground(t, ctx) {
        // Dotted winter horizon
        const horizon = Math.floor(ROWS * 0.44);
        const dotCol = packColor(84, 102, 132);
        for (let gy = horizon; gy < ROWS; gy++) {
          for (let gx = (gy % 2) * 2; gx < COLS; gx += 4) {
            const idx = gy * COLS + gx;
            ctx.chars[idx] = 46;
            ctx.colors[idx] = dotCol;
          }
        }
        for (let i = 0; i < bgStars.length; i++) {
          const st = bgStars[i];
          const idx = st.y * COLS + st.x;
          const tw = 0.5 + 0.5 * Math.sin(t * 2.1 + st.phase);
          const v = Math.round(120 + tw * 125);
          ctx.chars[idx] = st.ch.charCodeAt(0);
          ctx.colors[idx] = packColor(v, v + 10, Math.min(255, v + 25));
        }
      },
      renderForeground(t, rotY, ctx) {
        const cosY = Math.cos(rotY);
        const sinY = Math.sin(rotY);
        const cosX = Math.cos(this.tiltX);
        const sinX = Math.sin(this.tiltX);
        const snowCol = packColor(224, 240, 255);

        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          // Fall & wrap vertically inside the dome
          let fy = ((f.y - t * f.speed + 1.1) % 2.1 + 2.1) % 2.1 - 1.05;
          const sa = t * f.swirl;
          const fx = f.x * Math.cos(sa) - f.z * Math.sin(sa);
          const fz = f.x * Math.sin(sa) + f.z * Math.cos(sa);
          if (fx * fx + fy * fy + fz * fz > (domeR - 0.06) * (domeR - 0.06)) continue;

          const yAbs = fy + domeCenterY;
          const rx = fx * cosY + fz * sinY;
          const rz0 = -fx * sinY + fz * cosY;
          const ry = yAbs * cosX - rz0 * sinX;
          const rz = yAbs * sinX + rz0 * cosX;

          const depth = this.cameraZ - rz;
          if (depth <= 0.4) continue;
          const invZ = 1 / depth;
          const sx = Math.round(COLS * 0.5 + rx * invZ * this.scale * 1.92);
          const sy = Math.round(ROWS * 0.5 - ry * invZ * this.scale);
          if (sx < 0 || sx >= COLS || sy < 0 || sy >= ROWS) continue;
          const idx = sy * COLS + sx;
          if (invZ > ctx.zbuf[idx]) {
            ctx.zbuf[idx] = invZ;
            ctx.chars[idx] = f.ch.charCodeAt(0);
            ctx.colors[idx] = snowCol;
          }
        }
      },
      shadePoint(i, t, lum, ctx, rotNz) {
        const mat = this.cloud.mat[i];
        const r = this.cloud.r[i];
        const g = this.cloud.g[i];
        const bl = this.cloud.b[i];

        // Glass dome: only draw near the rim (Fresnel) so the cabin stays visible inside
        if (mat === 3) {
          const facing = Math.abs(rotNz);
          if (facing > 0.38) return null;
          const edgeStrength = 1 - facing / 0.38;
          return {
            r: r * (0.65 + 0.35 * edgeStrength),
            g: g * (0.65 + 0.35 * edgeStrength),
            b: bl * (0.75 + 0.25 * edgeStrength),
            ramp: RAMP_GLASS,
            lum: clamp(0.35 + edgeStrength * 0.65, 0, 1),
          };
        }

        // Glowing windows & roof snow
        if (mat === 4) {
          const glow = 0.85 + 0.15 * Math.sin(t * 3.0 + this.cloud.phase[i]);
          return {
            r: clamp(r * glow, 0, 255),
            g: clamp(g * glow, 0, 255),
            b: clamp(bl * glow, 0, 255),
            ramp: RAMP_WOOD,
            lum: clamp(0.7 + lum * 0.3, 0, 1),
          };
        }

        if (mat === 2) {
          const s = 0.35 + 0.72 * lum;
          return { r: r * s, g: g * s, b: bl * s, ramp: RAMP_WOOD, lum };
        }

        const s = 0.38 + 0.62 * lum;
        return { r: r * s, g: g * s, b: bl * s, ramp: RAMP_DEFAULT, lum };
      },
    };
  }

  // =========================================================================
  // Core 30 fps Renderer
  // =========================================================================
  const SCENES = {
    owl: buildOwlScene(),
    tree: buildTreeScene(),
    globe: buildGlobeScene(),
  };

  // Curated readable code snippets shown in the live code panel per scene
  const SCENE_CODE = {
    owl: {
      startLine: 46,
      lines: [
        'function renderOwlFrame(t, rotY) {',
        '  // plump owl body, ear tufts, and blinking right eyelid',
        '  const blinkCycle = t % 4.6;',
        '  const isWinking = blinkCycle > 4.25 && blinkCycle < 4.52;',
        '  for (let i = 0; i < cloud.count; i++) {',
        '    const rx = px[i] * cosY + pz[i] * sinY;',
        '    const rz = (-px[i] * sinY + pz[i] * cosY) * cosX + py[i] * sinX;',
        '    const invZ = 1 / (CAMERA_Z - rz);',
        '    const lum = clamp(dot(rotNormal, LIGHT_DIR) * 0.78 + 0.24, 0, 1);',
        '    if (isWinking && mat[i] === EYE_RIGHT) shadeEyelid(i, lum);',
        '    plotCell(sx, sy, invZ, RAMP_DEFAULT, shadeColor(i, lum));',
        '  }',
        '',
        '  // orbit 7 colorful mini ASCII badges around the owl',
        '  for (const badge of BADGES) {',
        '    const angle = badge.angle + t * badge.speed + rotY * 0.35;',
        '    drawBadgeSprite(Math.cos(angle) * badge.radius, badge.y, invZ);',
        '  }',
        '}',
      ],
    },
    tree: {
      startLine: 161,
      lines: [
        'function renderTreeFrame(t, rotY) {',
        '  // spiral golden tinsel garland along the pine envelope',
        '  for (let k = 0; k < GARLAND_STEPS; k++) {',
        '    const u = k / (GARLAND_STEPS - 1);',
        '    const ag = TAU * TURNS * u + 0.9;',
        '    const swag = -0.055 * Math.abs(Math.sin(ag * 2.5));',
        '    const rg = envelope(yg) + 0.05;',
        '    addGarlandPoint(Math.cos(ag) * rg, yg + swag, Math.sin(ag) * rg);',
        '  }',
        '',
        '  // 34 spherical baubles: red, gold, and silver via golden angle',
        '  for (let k = 0; k < BAUBLE_COUNT; k++) {',
        '    const angle = k * 2.39996 + rotY;',
        '    const twinkle = 0.72 + 0.28 * Math.sin(t * 4.2 + phase[k]);',
        '    const col = k % 3 === 0 ? RED : k % 3 === 1 ? GOLD : SILVER;',
        '    shadeSphere(cx, cy, cz, rad, col, twinkle);',
        '  }',
        '  drawStarfieldAndSnow(t, COLS, ROWS);',
        '}',
      ],
    },
    globe: {
      startLine: 78,
      lines: [
        'function renderSnowGlobe(t, rotY) {',
        '  // translucent icy-blue glass dome with Fresnel rim shading',
        '  for (let i = 0; i < DOME_POINTS; i++) {',
        '    const facing = Math.abs(rotNz);',
        '    if (facing > 0.38) continue;',
        '    const edge = 1 - facing / 0.38;',
        '    plotCell(sx, sy, invZ, RAMP_GLASS, ICE_BLUE, edge);',
        '  }',
        '',
        '  // cozy log cabin with warm glowing windows on snowy mound',
        '  for (let layer = 0; layer < LOG_LAYERS; layer++) {',
        '    const glow = 0.85 + 0.15 * Math.sin(t * 3.0 + phase[layer]);',
        '    shadeCabinWall(layer, CABIN_WOOD, WINDOW_GOLD, glow);',
        '  }',
        '',
        '  // 220 swirling snowflakes drifting inside the glass dome',
        '  for (const flake of SNOWFLAKES) {',
        '    const fy = wrapVertical(flake.y - t * flake.speed, DOME_R);',
        '    plotSnowflake(flake.x, fy, flake.z, rotY, SNOW_WHITE);',
        '  }',
        '}',
      ],
    },
  };

  function highlightCodeLine(raw) {
    const escaped = raw
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return escaped.replace(
      /(\/\/.*$)|('[^']*'|"[^"]*")|\b(function|const|let|for|if|else|return|continue|of)\b|\b([A-Z][A-Z0-9_]{1,})\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\()/g,
      (match, com, str, kw, constant, num, fn) => {
        if (com) return `<span class="tok-com">${com}</span>`;
        if (str) return `<span class="tok-str">${str}</span>`;
        if (kw) return `<span class="tok-kw">${kw}</span>`;
        if (constant) return `<span class="tok-const">${constant}</span>`;
        if (num) return `<span class="tok-num">${num}</span>`;
        if (fn) return `<span class="tok-fn">${fn}</span>`;
        return match;
      }
    );
  }

  const zbuf = new Float32Array(COLS * ROWS);
  const chars = new Uint16Array(COLS * ROWS);
  const colors = new Int32Array(COLS * ROWS);
  const renderCtx = { zbuf, chars, colors };

  // Light direction (normalized, upper-left-front)
  const L_LEN = Math.hypot(-0.42, 0.58, 0.7);
  const LX = -0.42 / L_LEN;
  const LY = 0.58 / L_LEN;
  const LZ = 0.7 / L_LEN;

  const stageEl = document.getElementById('ascii-stage');
  const timerEl = document.getElementById('hud-timer');
  const rotationEl = document.getElementById('hud-rotation');
  const extraEl = document.getElementById('hud-extra');
  const lettersEl = document.getElementById('hud-letters');
  const filenameEl = document.getElementById('scene-filename');
  const runStatusEl = document.getElementById('run-status');
  const runStatusTextEl = document.getElementById('run-status-text');
  const playPauseBtn = document.getElementById('play-pause-btn');
  const playPauseLabel = document.getElementById('play-pause-label');
  const playPauseIconPath = document.getElementById('play-pause-icon-path');
  const codeToggleBtn = document.getElementById('code-toggle-btn');
  const codePanelEl = document.getElementById('code-panel');
  const codeLinesEl = document.getElementById('code-lines');
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const toolbarWrapEl = document.getElementById('toolbar-wrap');
  const sceneButtons = Array.from(document.querySelectorAll('.scene-btn'));
  const themeButtons = Array.from(document.querySelectorAll('.theme-btn'));

  let codeLineEls = [];
  let activeTraceIndices = [];
  let lastActiveCodeIndex = -1;
  let targetCodeScrollTop = 0;
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  function renderCodePanel(sceneKey) {
    if (!codeLinesEl) return;
    const spec = SCENE_CODE[sceneKey];
    if (!spec) return;
    lastActiveCodeIndex = -1;
    targetCodeScrollTop = 0;
    activeTraceIndices = [];

    const html = spec.lines
      .map((raw, idx) => {
        const trimmed = raw.trim();
        if (trimmed && !trimmed.startsWith('//') && trimmed !== '}') {
          activeTraceIndices.push(idx);
        }
        const ln = spec.startLine + idx;
        return `<li class="code-line"><span class="code-ln">${ln}</span><span class="code-src">${highlightCodeLine(raw) || ' '}</span></li>`;
      })
      .join('');

    codeLinesEl.innerHTML = html;
    codeLineEls = Array.from(codeLinesEl.children || []);
    if (codePanelEl) codePanelEl.scrollTop = 0;
  }

  function updateActiveCodeLine(t) {
    if (!codePanelEl || codePanelEl.hidden || !activeTraceIndices.length || !codeLineEls.length) return;
    const step = Math.floor(t * 2.8) % activeTraceIndices.length;
    const targetIdx = activeTraceIndices[step];

    if (targetIdx !== lastActiveCodeIndex) {
      if (lastActiveCodeIndex >= 0 && codeLineEls[lastActiveCodeIndex]) {
        codeLineEls[lastActiveCodeIndex].removeAttribute('data-active');
      }
      const nextEl = codeLineEls[targetIdx];
      if (nextEl) {
        nextEl.setAttribute('data-active', 'true');
        if (typeof nextEl.offsetTop === 'number' && typeof codePanelEl.clientHeight === 'number' && codePanelEl.clientHeight > 0) {
          const lineTop = nextEl.offsetTop;
          const lineHeight = nextEl.offsetHeight || 20;
          const maxScroll = Math.max(0, (codePanelEl.scrollHeight || 0) - codePanelEl.clientHeight);
          targetCodeScrollTop = clamp(lineTop + lineHeight * 0.5 - codePanelEl.clientHeight * 0.5, 0, maxScroll);
          if (reducedMotionQuery.matches) {
            codePanelEl.scrollTop = targetCodeScrollTop;
          }
        }
      }
      lastActiveCodeIndex = targetIdx;
    }

    // Smoothly ease scroll position inside the panel on every 30 fps frame
    if (!reducedMotionQuery.matches && typeof codePanelEl.scrollTop === 'number') {
      const diff = targetCodeScrollTop - codePanelEl.scrollTop;
      if (Math.abs(diff) > 0.5) {
        codePanelEl.scrollTop += diff * 0.22;
      } else {
        codePanelEl.scrollTop = targetCodeScrollTop;
      }
    }
  }

  function getStoredTheme() {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Ignore storage access errors (e.g. blocked site data)
    }
    const metaContent = colorSchemeMeta?.getAttribute('content');
    if (metaContent === 'light' || metaContent === 'dark') return metaContent;
    return 'system';
  }

  let activeTheme = getStoredTheme();

  function syncThemeUI() {
    const systemIsDark = darkSchemeQuery.matches;
    isLightMode = activeTheme === 'light' || (activeTheme === 'system' && !systemIsDark);

    if (colorSchemeMeta) {
      colorSchemeMeta.setAttribute('content', activeTheme === 'system' ? 'light dark' : activeTheme);
    }

    themeButtons.forEach((btn) => {
      const mode = btn.dataset.theme;
      btn.setAttribute('aria-pressed', String(mode === activeTheme));
      if (mode === 'system') {
        btn.title = `System (currently ${systemIsDark ? 'dark' : 'light'})`;
      }
    });
  }

  function setTheme(mode, persist = true) {
    if (mode !== 'system' && mode !== 'light' && mode !== 'dark') return;
    activeTheme = mode;
    if (persist) {
      try {
        if (mode === 'system') {
          localStorage.removeItem(THEME_STORAGE_KEY);
        } else {
          localStorage.setItem(THEME_STORAGE_KEY, mode);
        }
      } catch {
        // Still apply theme even when persistence is unavailable
      }
    }
    syncThemeUI();
    renderFrame(SCENES[activeSceneKey], elapsed);
  }

  let activeSceneKey = 'owl';
  let elapsed = 0;
  let lastTimestamp = 0;
  let accumulator = 0;
  let isPlaying = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = 0;

  function renderFrame(scene, t) {
    zbuf.fill(-Infinity);
    chars.fill(32); // space
    colors.fill(-1);

    scene.renderBackground(t, renderCtx);

    const rotY = t * scene.rotSpeed;
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const cosX = Math.cos(scene.tiltX);
    const sinX = Math.sin(scene.tiltX);

    const { count, px, py, pz, nx, ny, nz } = scene.cloud;
    const camZ = scene.cameraZ;
    const scaleY = scene.scale;
    const scaleX = scaleY * 1.92;
    const halfCols = COLS * 0.5;
    const halfRows = ROWS * 0.5;

    for (let i = 0; i < count; i++) {
      const x0 = px[i];
      const y0 = py[i];
      const z0 = pz[i];

      // Rotate around Y then tilt X
      const rx = x0 * cosY + z0 * sinY;
      const rz0 = -x0 * sinY + z0 * cosY;
      const ry = y0 * cosX - rz0 * sinX;
      const rz = y0 * sinX + rz0 * cosX;

      const depth = camZ - rz;
      if (depth <= 0.4) continue;
      const invZ = 1 / depth;

      const sx = Math.round(halfCols + rx * invZ * scaleX);
      const sy = Math.round(halfRows - ry * invZ * scaleY);
      if (sx < 0 || sx >= COLS || sy < 0 || sy >= ROWS) continue;

      const idx = sy * COLS + sx;
      if (invZ <= zbuf[idx]) continue;

      // Rotate normal
      const nrx = nx[i] * cosY + nz[i] * sinY;
      const nrz0 = -nx[i] * sinY + nz[i] * cosY;
      const nry = ny[i] * cosX - nrz0 * sinX;
      const nrz = ny[i] * sinX + nrz0 * cosX;

      const dot = nrx * LX + nry * LY + nrz * LZ;
      const lum = clamp(dot * 0.78 + 0.24, 0, 1);

      const shaded = scene.shadePoint(i, t, lum, renderCtx, nrz);
      if (!shaded) continue;

      const ramp = shaded.ramp;
      const charIndex = clamp(Math.floor(shaded.lum * (ramp.length - 1)), 1, ramp.length - 1);

      zbuf[idx] = invZ;
      chars[idx] = ramp.charCodeAt(charIndex);
      colors[idx] = packColor(shaded.r, shaded.g, shaded.b);
    }

    scene.renderForeground(t, rotY, renderCtx);

    // Run-length encode colored spans per row for fast DOM updates
    const htmlParts = [];
    let letterCount = 0;

    for (let row = 0; row < ROWS; row++) {
      const rowOffset = row * COLS;
      let runColor = -2;
      let runText = '';

      for (let col = 0; col < COLS; col++) {
        const idx = rowOffset + col;
        const code = chars[idx];
        const colPacked = code === 32 ? -1 : colors[idx];
        if (code !== 32) letterCount++;

        if (colPacked !== runColor) {
          if (runText.length > 0) {
            if (runColor === -1) {
              htmlParts.push(runText);
            } else {
              htmlParts.push(`<span style="color:${colorToHex(runColor)}">${runText}</span>`);
            }
          }
          runColor = colPacked;
          runText = escapeHtmlChar(String.fromCharCode(code));
        } else {
          runText += escapeHtmlChar(String.fromCharCode(code));
        }
      }

      if (runText.length > 0) {
        if (runColor === -1) {
          htmlParts.push(runText);
        } else {
          htmlParts.push(`<span style="color:${colorToHex(runColor)}">${runText}</span>`);
        }
      }
      if (row < ROWS - 1) htmlParts.push('\n');
    }

    stageEl.innerHTML = htmlParts.join('');

    // Update terminal HUD
    const deg = ((rotY * 180) / Math.PI) % 360;
    timerEl.textContent = `t ${t.toFixed(2).padStart(5, '0')}s`;
    rotationEl.textContent = `rotation ${deg.toFixed(2)}°`;
    extraEl.textContent = scene.extraLabel(t);
    lettersEl.textContent = `letters ${letterCount.toLocaleString('en-US')}`;
    updateActiveCodeLine(t);
  }

  // =========================================================================
  // Playback Loop (fixed 30 fps step)
  // =========================================================================
  function syncPlaybackUI() {
    if (isPlaying) {
      playPauseLabel.textContent = 'Pause';
      playPauseIconPath.setAttribute('d', 'M4 3h3v10H4zM9 3h3v10H9z');
      runStatusEl.removeAttribute('data-paused');
      runStatusTextEl.textContent = `running · ${FPS} fps`;
    } else {
      playPauseLabel.textContent = 'Play';
      playPauseIconPath.setAttribute('d', 'M4.5 3.2 13 8l-8.5 4.8V3.2Z');
      runStatusEl.setAttribute('data-paused', 'true');
      runStatusTextEl.textContent = `paused · ${FPS} fps`;
    }
  }

  function tick(now) {
    if (!isPlaying) return;
    if (!lastTimestamp) lastTimestamp = now;
    const dt = Math.min(now - lastTimestamp, 120);
    lastTimestamp = now;
    accumulator += dt;

    if (accumulator >= FRAME_MS) {
      const steps = Math.floor(accumulator / FRAME_MS);
      accumulator -= steps * FRAME_MS;
      elapsed += (steps * FRAME_MS) / 1000;
      renderFrame(SCENES[activeSceneKey], elapsed);
    }

    rafId = requestAnimationFrame(tick);
  }

  function setPlaying(next) {
    isPlaying = next;
    syncPlaybackUI();
    if (isPlaying) {
      lastTimestamp = 0;
      accumulator = 0;
      rafId = requestAnimationFrame(tick);
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function selectScene(key) {
    if (!SCENES[key]) return;
    activeSceneKey = key;
    elapsed = 0;
    lastTimestamp = 0;
    accumulator = 0;

    sceneButtons.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.scene === key));
    });
    filenameEl.textContent = SCENES[key].filename;
    renderCodePanel(key);
    renderFrame(SCENES[key], elapsed);
  }

  // =========================================================================
  // Controls, Invoker Commands Copy + Fallbacks, & Roving Tabindex Fallback
  // =========================================================================
  sceneButtons.forEach((btn) => {
    btn.addEventListener('click', () => selectScene(btn.dataset.scene));
  });

  themeButtons.forEach((btn) => {
    btn.addEventListener('click', () => setTheme(btn.dataset.theme));
  });

  darkSchemeQuery.addEventListener?.('change', () => {
    syncThemeUI();
    renderFrame(SCENES[activeSceneKey], elapsed);
  });

  window.addEventListener?.('storage', (event) => {
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
    const next = event.newValue === 'light' || event.newValue === 'dark' ? event.newValue : 'system';
    setTheme(next, false);
  });

  playPauseBtn.addEventListener('click', () => setPlaying(!isPlaying));

  if (codeToggleBtn && codePanelEl) {
    codeToggleBtn.addEventListener('click', () => {
      const nextOpen = codePanelEl.hidden;
      codePanelEl.hidden = !nextOpen;
      codeToggleBtn.setAttribute('aria-pressed', String(nextOpen));
      if (nextOpen) {
        lastActiveCodeIndex = -1;
        updateActiveCodeLine(elapsed);
      }
    });
  }

  // Mobile floating menu toggle, outside-click dismiss, and Escape handling
  if (mobileMenuBtn && toolbarWrapEl) {
    const setMobileMenuOpen = (open) => {
      if (open) toolbarWrapEl.setAttribute('data-open', 'true');
      else toolbarWrapEl.removeAttribute('data-open');
      mobileMenuBtn.setAttribute('aria-expanded', String(open));
    };

    mobileMenuBtn.addEventListener('click', (event) => {
      event.stopPropagation?.();
      const isOpen = toolbarWrapEl.getAttribute('data-open') === 'true';
      setMobileMenuOpen(!isOpen);
    });

    document.addEventListener('click', (event) => {
      if (toolbarWrapEl.getAttribute('data-open') !== 'true') return;
      const target = event.target;
      if (toolbarWrapEl.contains?.(target) || mobileMenuBtn.contains?.(target)) return;
      setMobileMenuOpen(false);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && toolbarWrapEl.getAttribute('data-open') === 'true') {
        setMobileMenuOpen(false);
        mobileMenuBtn.focus?.();
      }
    });

    const mobileQuery = window.matchMedia('(max-width: 640px)');
    mobileQuery.addEventListener?.('change', (event) => {
      if (!event.matches) setMobileMenuOpen(false);
    });
  }

  // Copy button with Invoker Commands + Async Clipboard + legacy fallback
  const copyTimers = new WeakMap();
  let lastCopyMessage = '';

  function legacyCopy(text) {
    const previousFocus = document.activeElement;
    const field = Object.assign(document.createElement('textarea'), { value: text });
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
    document.body.append(field);
    field.select();
    try {
      return document.execCommand('copy');
    } finally {
      field.remove();
      previousFocus?.focus({ preventScroll: true });
    }
  }

  function reportCopy(button, ok) {
    const tip = button.nextElementSibling;
    if (!tip) return;
    clearTimeout(copyTimers.get(button));
    button.removeAttribute('data-copied');
    button.removeAttribute('data-failed');

    let message = ok ? 'Copied ASCII' : 'Copy failed';
    if (message === lastCopyMessage) message += '\u00A0';
    lastCopyMessage = message;

    tip.textContent = '';
    void button.offsetWidth;
    button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
    requestAnimationFrame(() => {
      tip.textContent = message;
    });

    copyTimers.set(
      button,
      setTimeout(() => {
        button.removeAttribute('data-copied');
        button.removeAttribute('data-failed');
        tip.textContent = '';
      }, 2000)
    );
  }

  async function copyFromTarget(button, target) {
    // Use textContent on <pre> to preserve exact ASCII leading spaces and line breaks
    const text = target.textContent;
    if (!text) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else if (!legacyCopy(text)) {
        throw new Error('Copy failed');
      }
      reportCopy(button, true);
    } catch {
      if (legacyCopy(text)) {
        reportCopy(button, true);
      } else {
        reportCopy(button, false);
      }
    }
  }

  if ('CommandEvent' in window) {
    document.addEventListener(
      'command',
      (event) => {
        if (event.command === '--copy') {
          copyFromTarget(event.source, event.target);
        }
      },
      true
    );
  } else {
    document.addEventListener('click', (event) => {
      if (event.defaultPrevented) return;
      const button = event.target.closest('button[command="--copy"]');
      if (!button) return;
      const target = document.getElementById(button.getAttribute('commandfor'));
      if (target) copyFromTarget(button, target);
    });
  }

  // Fallback roving tabindex for toolbar when native focusgroup is unavailable
  if (!('focusGroup' in HTMLElement.prototype)) {
    const toolbar = document.querySelector('[role="toolbar"]');
    if (toolbar) {
      const items = Array.from(toolbar.querySelectorAll('button'));
      items.forEach((b, i) => {
        b.tabIndex = i === 0 ? 0 : -1;
      });
      toolbar.addEventListener('focusin', ({ target }) => {
        if (items.includes(target)) {
          items.forEach((b) => {
            b.tabIndex = b === target ? 0 : -1;
          });
        }
      });
      toolbar.addEventListener('keydown', (event) => {
        const currentIndex = items.indexOf(document.activeElement);
        if (currentIndex === -1) return;
        const rtl = getComputedStyle(toolbar).direction === 'rtl';
        let nextIndex = -1;
        if (event.key === 'ArrowRight') nextIndex = (currentIndex + (rtl ? -1 : 1) + items.length) % items.length;
        else if (event.key === 'ArrowLeft') nextIndex = (currentIndex + (rtl ? 1 : -1) + items.length) % items.length;
        else if (event.key === 'Home') nextIndex = 0;
        else if (event.key === 'End') nextIndex = items.length - 1;
        if (nextIndex !== -1) {
          event.preventDefault();
          items[nextIndex].focus();
        }
      });
    }
  }

  // Convenience keyboard shortcuts when not focused on an interactive button
  document.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'BUTTON' || activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

    if (event.code === 'Space') {
      event.preventDefault();
      setPlaying(!isPlaying);
    } else if (event.key === '1') {
      selectScene('owl');
    } else if (event.key === '2') {
      selectScene('tree');
    } else if (event.key === '3') {
      selectScene('globe');
    } else if (event.key === 'c' || event.key === 'C') {
      const copyBtn = document.getElementById('copy-btn');
      if (copyBtn) copyFromTarget(copyBtn, stageEl);
    }
  });

  // Pause rendering when tab is hidden to save CPU, resume when visible
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else if (isPlaying) {
      lastTimestamp = 0;
      accumulator = 0;
      rafId = requestAnimationFrame(tick);
    }
  });

  // Initial render
  syncThemeUI();
  syncPlaybackUI();
  renderCodePanel(activeSceneKey);
  renderFrame(SCENES[activeSceneKey], elapsed);
  if (isPlaying) {
    rafId = requestAnimationFrame(tick);
  }
})();
