/**
 * 星图·星光圣域
 * 星图渲染 + 右侧信息交互
 *
 * 依赖：starmap-data.js（提供 STARMAP_DATA）
 */

// ── 依赖检查 ──
if (typeof STARMAP_DATA === 'undefined') {
  console.error(
    'starmap.js: 缺少星系数据。请确保先加载 starmap-data.js'
  );
}

// ── DOM 引用 ──
const canvas = document.getElementById("starmap-canvas");
const ctx = canvas.getContext("2d");
const infoContainer = document.getElementById("system-info");

let selectedId = null;
let hoveredId = null;
let fadeTimer = null;
let overviewMode = false;   // 全面浏览中：缩放 / 星系点击 / 信息栏都禁用

// ── 过渡动画参数 ──
const ANIM_SPEED = 0.05;   // 每帧插值步长（越大越快）

// 为每个星系创建动画状态（初始默认态：半透明星点 #D6E2FF）
const animState = {};
STARMAP_DATA.forEach(sys => {
  animState[sys.id] = {
    glowAlpha: 0,          // 光晕不透明度
    glowR: 106, glowG: 126, glowB: 208, // 默认蓝紫 (#6A7ED0)
    dotBrightness: 0.90,      // 星点透明度（0.90：接近实心的星点）
    nameBrightness: 0,        // 名称透明度（0=完全透明）
  };
});

let animFrameId = null;

// ── 获取目标状态 ──
function getTargetState(sysId) {
  if (selectedId === sysId) {
    // 选中态：奶油金星系核心光晕 + 不透明暖白星点
    return {
      glowAlpha: 0.50,
      glowR: 255, glowG: 214, glowB: 150,  // #FFD696
      dotBrightness: 1.0,        // 完全不透明
      nameBrightness: 1,
    };
  } else if (hoveredId === sysId) {
    // 悬停态：柔和奶油光晕 + 较高透明度
    return {
      glowAlpha: 0.26,
      glowR: 255, glowG: 224, glowB: 176,  // #FFE0B0
      dotBrightness: 0.98,       // 较明显
      nameBrightness: 0.9,
    };
  } else {
    // 默认态：极淡蓝紫光晕、半透明蓝白星点
    return {
      glowAlpha: 0.10,
      glowR: 106, glowG: 126, glowB: 208,  // #6A7ED0
      dotBrightness: 0.90,
      nameBrightness: 0,
    };
  }
}

// ── 更新动画状态（插值） ──
function updateAnimState() {
  let needsUpdate = false;
  STARMAP_DATA.forEach(sys => {
    const s = animState[sys.id];
    const target = getTargetState(sys.id);

    const lerp = (a, b) => a + (b - a) * ANIM_SPEED;
    const nearEnough = (a, b) => Math.abs(a - b) < 0.001;

    function updateField(name, targetVal) {
      if (!nearEnough(s[name], targetVal)) {
        s[name] = lerp(s[name], targetVal);
        needsUpdate = true;
      } else {
        s[name] = targetVal;
      }
    }

    updateField('glowAlpha', target.glowAlpha);
    updateField('glowR', target.glowR);
    updateField('glowG', target.glowG);
    updateField('glowB', target.glowB);
    updateField('dotBrightness', target.dotBrightness);
    updateField('nameBrightness', target.nameBrightness);
  });

  if (needsUpdate) {
    drawStarMap();
    animFrameId = requestAnimationFrame(updateAnimState);
  } else {
    if (animFrameId) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }
  }
}

// ── 触发动画 ──
function startAnimation() {
  if (animFrameId) {
    cancelAnimationFrame(animFrameId);
  }
  animFrameId = requestAnimationFrame(updateAnimState);
}

// ── 画布尺寸管理 ──
// 画布是 position:absolute 铺满 .starmap-layout 的，所以按外层布局盒子定尺寸。
// 用 clientWidth / clientHeight（布局尺寸），不用 getBoundingClientRect()：首访的
// 加载屏会给 <main> 挂 scale(0.992)，getBoundingClientRect 会把视觉缩放算进去，
// 画布从此比容器小 0.8%（底部 / 右侧露出接缝）；布局尺寸不受 transform 影响。
const canvasHost = canvas.closest(".starmap-layout") || canvas.parentElement;

function resizeCanvas() {
  const w = canvasHost.clientWidth;
  const h = canvasHost.clientHeight;
  if (!w || !h) return;                       // 布局还没展开：等 ResizeObserver 再来一次
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.scale(dpr, dpr);
}

/* 布局尺寸一变（滚动条出现 / 消失、窗口缩放、窄屏抽屉换位）就重新定尺寸并重画。
   连续回调合并进一帧，避免反复清空画布。 */
let resizeRaf = 0;
function scheduleResize() {
  if (resizeRaf) return;
  resizeRaf = requestAnimationFrame(function () {
    resizeRaf = 0;
    resizeCanvas();
    drawStarMap();
  });
}
if (typeof ResizeObserver === "function") {
  new ResizeObserver(scheduleResize).observe(canvasHost);
}
// ── 画布坐标 → 逻辑坐标 ──
// 用布局尺寸（clientWidth/Height）而不是 getBoundingClientRect()：
// 绘制空间是画布自己的 CSS 像素，不能把父级的视觉缩放算进来（同 resizeCanvas）。
function getCanvasScale() {
  return { w: canvas.clientWidth, h: canvas.clientHeight };
}

// ── 星系坐标 → 画布像素 ──
// starmap-data.js 里的 x / y 就是「小格」坐标（原点 = 维斯佩拉 = (0, 0)），
// 位置交给背景的同一个变换函数算：小格坐标 * 格距 + 原点屏幕位置。
// 所以任何比例尺下星系都精确落在小坐标格点上（实测偏差 0），
// 而且相对位置永远固定，不会随窗口宽高比漂移。
// 星系只保证在小坐标上是整数格，在中/大坐标上不一定落在交点上（与坐标纸用法一致）。
// canvas 左上角与视口左上角重合（画布铺满内容区），所以视口像素即画布像素。
function systemPixel(sys, w, h) {
  const C = window.SSS_COORD;
  if (C) {
    const p = C.snap(sys.x, sys.y);   // 与网格同一套原点 / 缩放 / 吸附
    return { px: p[0], py: p[1] };
  }
  // 背景脚本没加载时的兜底：以视口中心为原点，按 40 小格高近似绘制
  const c = Math.min(w, h) / 40;
  return { px: w / 2 + sys.x * c, py: h / 2 + sys.y * c };
}

// ── 势力范围（滤镜） ──
// 势力数据在 STARMAP_DATA[].faction（CSV 的 faction 列）；颜色是各势力的代表色。
// 范围按「同一势力的星系连线 → 最外侧连线」来画：把连通星系的外壳（凸包）作为领地，
// 外框不透明、内部 50% 填充；不同势力外壳重叠的部分画成交替斜线（冲突）。
// 只有 3 个及以上星系的连通范围才画边境 —— 只有一两个星系的势力视为没有边境。
// 凸包顶点上的星点天然落在边境线上；离边境线不到 1 小格的内部星系，边境会在它那里
// 折一下、正好从它中心穿过（见 snapFactionBorder），免得星点贴着边框却不算在边上。
// 实控边境之外还有一圈「影响力范围」：从凸包向外扩张 5 小格，更透明、边线更细更淡的实线
// （1–2 个星系、没有边境的势力同样有影响力：单个星系是圆、两个星系是胶囊）；
// 两个势力的影响力重叠时在两侧领地最近点的中垂线处对半分（见 buildInfluenceZones）。
const FACTION_COLORS = {
  "SSS": "#3A3072",                               //星光圣域
  "U.N.E.": "#0057A0",                            //地球联合国
  "HTL" : "#DAA520",                              //汉莎联盟
  "N.E." : "#FF4500",                             //诺顿帝国
  "OAF" : "#7FFF00",                              //阿尔赫尼托追随者教团
  "IDC" : "#00BFFF",                              //星际防御联盟
  "R.V." : "#F3A1CC",                             //瓦尔基里共和国
  "LibFed" : "#096BE0",                           //自由联邦
  "S.E." : "#04A200",                             //萨尔玛帝国
  "N.S.E." : "#136701",                           //新萨尔玛帝国
  "MIF" : "#FF6200",                              //“熔火”工业联邦
};
const FACTION_FALLBACK_COLOR = "#6B7A99";   // 新势力还没配色时的中性灰
const FACTION_LINK_MAX = 100;               // 曼哈顿距离阈值（小格）
const FACTION_MIN_SYSTEMS = 3;              // 少于 3 个星系的连通范围视为没有边境
const FACTION_EDGE_SNAP = 1;                // 内部星系距边境线 < 1 小格时，边境改从它中心穿过
const FACTION_MIN_RADIUS = 4;               // 退化范围的半径（完全共线的壳 / 连线检测里的单星系占位圆）
const FACTION_INFLUENCE_RADIUS = 5;         // 影响力范围：边境向外扩张 5 小格（不是实控）
const FACTION_INFLUENCE_FILL = 0.16;        // 影响力铺底透明度（实控领地是 0.5，所以更透）
const FACTION_INFLUENCE_EDGE = 0.3;         // 影响力边线透明度（实控边线是不透明的，所以更淡）
const FACTION_INFLUENCE_WIDTH = 1;          // 影响力边线宽度（实控边线 1.5，所以更细）

let displayMode = "none";                   // "none" | "faction" | 以后新增的滤镜 id
let factionTerritories = null;              // 世界坐标下算好的领地 / 冲突，首次绘制时构建
let factionMix = 0;                         // 0 = 常规色，1 = 势力范围色（切换时缓动）
let factionTweenRaf = 0;
let normalSky = null;                       // 常规背景色快照（从背景引擎读，切回来时用）
let skySwapTimer = 0;

/* 滤镜注册表：加新滤镜时在这里加一项（id / name / en / palette），
   再在 drawStarMap / setDisplayMode 里补对应的绘制与色板分支即可。
   palette 有值 = 该滤镜使用独立整页色板（目前只有势力范围的 filter-faction）。 */
const FILTERS = [
  { id: "none", name: "无", en: "NONE", palette: null },
  { id: "faction", name: "势力", en: "TERRITORY", palette: "faction" }
];

/* 势力范围滤镜下的背景：参考图 2 的深蓝黑星野（#0D1D46 → #000B29） */
const FILTER_SKY = {
  SKY_TOP: "#0D1D46",
  SKY_MID: "#051333",
  SKY_BOTTOM: "#000B29",
  SKY_GLOW: {
    x: 0.5,
    y: 0.42,
    r: 0.8,
    mid: 0.62,
    inner: "rgba(36, 56, 128, 0.22)",
    outer: "rgba(0, 11, 41, 0)"
  },
  COORD_MINOR: "rgba(150, 178, 255, 0.05)",
  COORD_MEDIUM_C: "rgba(160, 188, 255, 0.09)",
  COORD_MAJOR_C: "rgba(178, 200, 255, 0.15)",
  COORD_AXIS: "rgba(185, 204, 255, 0.22)"
};

/* 背景画布换色：先淡出（.hex-bg 的 CSS transition），换 CFG 色再重画，然后淡入。
   和星图自己的 tween 分开：星点 / 领地由 factionMix 缓动。 */
function applySkyPalette(filterMode) {
  const hex = document.querySelector(".hex-bg");
  const engine = window.SSSHex;
  if (!hex || !engine || !engine.cfg) return;   // 背景没起来：只切 CSS 色板
  if (!normalSky) {
    const c = engine.cfg;
    normalSky = {
      SKY_TOP: c.SKY_TOP, SKY_MID: c.SKY_MID, SKY_BOTTOM: c.SKY_BOTTOM,
      SKY_GLOW: c.SKY_GLOW,
      COORD_MINOR: c.COORD_MINOR, COORD_MEDIUM_C: c.COORD_MEDIUM_C,
      COORD_MAJOR_C: c.COORD_MAJOR_C, COORD_AXIS: c.COORD_AXIS
    };
  }
  if (skySwapTimer) { clearTimeout(skySwapTimer); skySwapTimer = 0; }
  hex.style.opacity = "0";
  skySwapTimer = window.setTimeout(function () {
    const c = engine.cfg;
    const src = filterMode ? FILTER_SKY : normalSky;
    c.SKY_TOP = src.SKY_TOP;
    c.SKY_MID = src.SKY_MID;
    c.SKY_BOTTOM = src.SKY_BOTTOM;
    c.SKY_GLOW = src.SKY_GLOW;
    c.COORD_MINOR = src.COORD_MINOR;
    c.COORD_MEDIUM_C = src.COORD_MEDIUM_C;
    c.COORD_MAJOR_C = src.COORD_MAJOR_C;
    c.COORD_AXIS = src.COORD_AXIS;
    engine.redraw();
    hex.style.opacity = "1";
    skySwapTimer = 0;
  }, 240);
}

/* 势力范围强度缓动：星点 / 光晕 / 外圈 / 领地透明度都按 factionMix 插值 */
function tweenFaction(targetOn) {
  const to = targetOn ? 1 : 0;
  if (factionTweenRaf) { cancelAnimationFrame(factionTweenRaf); factionTweenRaf = 0; }
  const from = factionMix;
  if (Math.abs(to - from) < 0.001) {
    factionMix = to;
    drawStarMap();
    return;
  }
  const start = performance.now();
  const duration = 420;
  const step = function (now) {
    const t = Math.min(1, (now - start) / duration);
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    factionMix = from + (to - from) * e;
    drawStarMap();
    if (t < 1) {
      factionTweenRaf = requestAnimationFrame(step);
    } else {
      factionMix = to;
      factionTweenRaf = 0;
      drawStarMap();
    }
  };
  factionTweenRaf = requestAnimationFrame(step);
}

function factionColor(name) {
  return FACTION_COLORS[name] || FACTION_FALLBACK_COLOR;
}

/* 小格坐标 → 画布像素。系统点仍走 systemPixel（吸附到格点）；
   领地多边形的顶点可能是小数（圆 / 胶囊），这里不吸附，保持轮廓平滑。 */
function worldToPixel(x, y) {
  const C = window.SSS_COORD;
  if (C) {
    const cell = C.cell();
    const pan = C.pan();
    return { px: x * cell + pan[0], py: y * cell + pan[1] };
  }
  const { w, h } = getCanvasScale();
  const c = Math.min(w, h) / 40;
  return { px: w / 2 + x * c, py: h / 2 + y * c };
}

// ── 几何工具（全部在世界坐标 / 小格里算） ──
function cross2(ax, ay, bx, by) { return ax * by - ay * bx; }

function polygonSignedArea(poly) {
  let area = 0;
  for (let i = 0, n = poly.length; i < n; i++) {
    const p = poly[i], q = poly[(i + 1) % n];
    area += p.x * q.y - q.x * p.y;
  }
  return area / 2;
}
function ensureCCW(poly) {
  return polygonSignedArea(poly) < 0 ? poly.slice().reverse() : poly;
}

function convexHull(points) {
  const pts = points.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length <= 2) return pts;

  const build = (list) => {
    const out = [];
    for (const p of list) {
      while (out.length >= 2) {
        const a = out[out.length - 2], b = out[out.length - 1];
        if (cross2(b.x - a.x, b.y - a.y, p.x - b.x, p.y - b.y) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out;
  };

  const lower = build(pts);
  const upper = build(pts.slice().reverse());
  lower.pop();
  upper.pop();
  return ensureCCW(lower.concat(upper));
}

function pointInPolygon(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) &&
        p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

function segmentsIntersect(p1, p2, p3, p4) {
  const d1 = cross2(p2.x - p1.x, p2.y - p1.y, p3.x - p1.x, p3.y - p1.y);
  const d2 = cross2(p2.x - p1.x, p2.y - p1.y, p4.x - p1.x, p4.y - p1.y);
  const d3 = cross2(p4.x - p3.x, p4.y - p3.y, p1.x - p3.x, p1.y - p3.y);
  const d4 = cross2(p4.x - p3.x, p4.y - p3.y, p2.x - p3.x, p2.y - p3.y);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
         ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

function segmentIntersectsPolygon(a, b, poly) {
  if (!poly || poly.length < 3) return false;
  if (pointInPolygon(a, poly) || pointInPolygon(b, poly)) return true;
  for (let i = 0, n = poly.length; i < n; i++) {
    if (segmentsIntersect(a, b, poly[i], poly[(i + 1) % n])) return true;
  }
  return false;
}

/* 线段交点（用于 Sutherland–Hodgman 裁剪） */
function lineIntersection(p1, p2, p3, p4) {
  const d = cross2(p2.x - p1.x, p2.y - p1.y, p4.x - p3.x, p4.y - p3.y);
  if (Math.abs(d) < 1e-9) return { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
  const t = cross2(p3.x - p1.x, p3.y - p1.y, p4.x - p3.x, p4.y - p3.y) / d;
  return { x: p1.x + (p2.x - p1.x) * t, y: p1.y + (p2.y - p1.y) * t };
}

/* 两个凸多边形求交（clip 为逆时针） */
function clipPolygon(subject, clip) {
  let output = subject;
  for (let i = 0, n = clip.length; i < n && output.length; i++) {
    const a = clip[i], b = clip[(i + 1) % n];
    const input = output;
    output = [];
    const inside = (p) => cross2(b.x - a.x, b.y - a.y, p.x - a.x, p.y - a.y) >= -1e-9;
    for (let j = 0; j < input.length; j++) {
      const cur = input[j];
      const prev = input[(j + input.length - 1) % input.length];
      const curIn = inside(cur), prevIn = inside(prev);
      if (curIn) {
        if (!prevIn) output.push(lineIntersection(prev, cur, a, b));
        output.push(cur);
      } else if (prevIn) {
        output.push(lineIntersection(prev, cur, a, b));
      }
    }
  }
  return output;
}

function circlePolygon(cx, cy, r, steps = 24) {
  const out = [];
  for (let i = 0; i < steps; i++) {
    const t = (Math.PI * 2 * i) / steps;
    out.push({ x: cx + Math.cos(t) * r, y: cy + Math.sin(t) * r });
  }
  return out;
}

/* 两个星系（或刚好共线的点集）退化成一条线：给一条带圆头的胶囊范围 */
function capsulePolygon(a, b, r) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (!len) return circlePolygon(a.x, a.y, r);
  const ang = Math.atan2(dy, dx);
  const steps = 8;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = ang + Math.PI / 2 - (Math.PI * i) / steps;
    pts.push({ x: b.x + Math.cos(t) * r, y: b.y + Math.sin(t) * r });
  }
  for (let i = 0; i <= steps; i++) {
    const t = ang - Math.PI / 2 - (Math.PI * i) / steps;
    pts.push({ x: a.x + Math.cos(t) * r, y: a.y + Math.sin(t) * r });
  }
  return ensureCCW(pts);
}

/* 同一势力的星系先按「连线」连通：
   曼哈顿距离 > 100 且这条线穿过别的势力范围时，视为没有这条连线。 */
function factionComponents(faction, factions) {
  const n = faction.systems.length;
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const union = (i, j) => {
    const a = find(i), b = find(j);
    if (a !== b) parent[a] = b;
  };

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = faction.points[i], b = faction.points[j];
      if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > FACTION_LINK_MAX) {
        let blocked = false;
        for (const other of factions) {
          if (other === faction) continue;
          const otherPoly = other.hull ||
            (other.points.length ? circlePolygon(other.points[0].x, other.points[0].y, FACTION_MIN_RADIUS) : null);
          if (segmentIntersectsPolygon(a, b, otherPoly)) { blocked = true; break; }
        }
        if (blocked) continue;
      }
      union(i, j);
    }
  }

  const groups = new Map();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(faction.points[i]);
  }
  return Array.from(groups.values());
}

function groupPolygon(points) {
  if (!points.length) return null;
  if (points.length >= 3) {
    const hull = convexHull(points);
    if (hull.length >= 3) return ensureCCW(hull);
    /* 三点以上却完全共线：壳退化成一条线，仍给一条胶囊范围（这不算「只有一两个星系」） */
  }
  let far = 0, farDist = -1;
  for (let i = 1; i < points.length; i++) {
    const d = Math.hypot(points[i].x - points[0].x, points[i].y - points[0].y);
    if (d > farDist) { farDist = d; far = i; }
  }
  if (far > 0) return capsulePolygon(points[0], points[far], FACTION_MIN_RADIUS);
  return circlePolygon(points[0].x, points[0].y, FACTION_MIN_RADIUS);
}

/* 点到多边形最近一条边的距离（端点按端点算；落在顶点上时距离为 0） */
function nearestPolygonEdge(p, poly) {
  let best = { index: -1, distance: Infinity };
  for (let i = 0, n = poly.length; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    const vx = b.x - a.x, vy = b.y - a.y;
    const len2 = vx * vx + vy * vy;
    if (!len2) continue;
    let t = ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(p.x - (a.x + t * vx), p.y - (a.y + t * vy));
    if (d < best.distance) best = { index: i, distance: d };
  }
  return best;
}

/* 边境吸附：内部星系离边境线不到 1 小格时，说明它其实是一颗「边境星系」，
   边境要在它那里折一下、正好从它中心穿过（不把它挪走，也不改动别的星）。
   做法：把最近那条边在投影处拆开，按投影顺序把这些星点串进去；每条边在原顶点之间
   只多折进不到 1 小格，形状仍然简单（描边、填充、相交都按普通多边形处理）。 */
function snapFactionBorder(polygon, points) {
  const n = polygon.length;
  const inserts = polygon.map(() => []);

  for (const p of points) {
    const near = nearestPolygonEdge(p, polygon);
    if (near.index >= 0 && near.distance > 1e-9 && near.distance < FACTION_EDGE_SNAP) {
      inserts[near.index].push(p);
    }
  }
  if (!inserts.some((list) => list.length)) return polygon;

  const out = [];
  for (let i = 0; i < n; i++) {
    out.push(polygon[i]);
    const list = inserts[i];
    if (!list.length) continue;
    /* 同一条边上有多颗时按沿边的顺序插，别把折线自己拧成麻花 */
    const a = polygon[i], b = polygon[(i + 1) % n];
    const vx = b.x - a.x, vy = b.y - a.y;
    const len2 = vx * vx + vy * vy || 1;
    list
      .slice()
      .sort((u, v) =>
        ((u.x - a.x) * vx + (u.y - a.y) * vy) / len2 -
        ((v.x - a.x) * vx + (v.y - a.y) * vy) / len2)
      .forEach((p) => out.push({ x: p.x, y: p.y }));
  }
  return out;
}

/* 凸多边形向外扩张 r（圆角）：每条边外移 r，每个顶点用一段圆弧接上。
   影响力范围从「凸包」算，不从带小折角的实控边境算 —— 折角深度不到 1 小格，
   直接外扩 5 格会把那道折角放大成尖刺，而两者本来只差不到 1 小格。 */
function inflateConvexPolygon(poly, r) {
  const n = poly.length;
  const out = [];
  const ARC_STEPS = 6;
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    const vx = b.x - a.x, vy = b.y - a.y;
    const len = Math.hypot(vx, vy) || 1;
    const nx = vy / len, ny = -vx / len;          // 逆时针多边形：右法线朝外
    out.push({ x: a.x + nx * r, y: a.y + ny * r });
    out.push({ x: b.x + nx * r, y: b.y + ny * r });

    /* 顶点 b 的圆角：外法线从这条边转到下一条边。凸顶点转过的角在 (0, π)，
       凹顶点（理论上不该出现在凸包里）就不画圆弧，直接连下一段。 */
    const d = poly[(i + 2) % n];
    const wx = d.x - b.x, wy = d.y - b.y;
    const wlen = Math.hypot(wx, wy) || 1;
    const mx = wy / wlen, my = -wx / wlen;
    const a0 = Math.atan2(ny, nx);
    let sweep = Math.atan2(my, mx) - a0;
    while (sweep > Math.PI) sweep -= Math.PI * 2;
    while (sweep < -Math.PI) sweep += Math.PI * 2;
    if (sweep <= 1e-6) continue;
    for (let k = 1; k < ARC_STEPS; k++) {
      const t = a0 + (sweep * k) / ARC_STEPS;
      out.push({ x: b.x + Math.cos(t) * r, y: b.y + Math.sin(t) * r });
    }
  }
  return out;
}

/* 两个凸多边形是否相交（分离轴：任一条边法线能把两者投影分开就不相交）。
   留 1e-6 的余量：被中分线切开的两个影响力范围会共用同一条边界，
   数值误差不该把它们再判成「重叠」。 */
function convexPolygonsOverlap(A, B) {
  for (const poly of [A, B]) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const nx = a.y - b.y, ny = b.x - a.x;
      let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
      for (const p of A) {
        const v = p.x * nx + p.y * ny;
        if (v < minA) minA = v;
        if (v > maxA) maxA = v;
      }
      for (const p of B) {
        const v = p.x * nx + p.y * ny;
        if (v < minB) minB = v;
        if (v > maxB) maxB = v;
      }
      if (maxA <= minB + 1e-6 || maxB <= minA + 1e-6) return false;
    }
  }
  return true;
}

/* 凸多边形上离 q 最近的点（最近边上的垂足；落在边外时按端点算） */
function nearestPointOnPolygon(q, poly) {
  let best = null;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const vx = b.x - a.x, vy = b.y - a.y;
    const len2 = vx * vx + vy * vy || 1;
    let t = ((q.x - a.x) * vx + (q.y - a.y) * vy) / len2;
    t = Math.max(0, Math.min(1, t));
    const p = { x: a.x + t * vx, y: a.y + t * vy };
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (!best || d < best.distance) best = { point: p, distance: d };
  }
  return best;
}

/* 两块领地之间最近的一对点：影响力范围重叠时，用它连线的中垂线把重叠对半分 */
function closestPointsBetween(A, B) {
  let best = null;
  for (const p of A) {
    const hit = nearestPointOnPolygon(p, B);
    if (!best || hit.distance < best.distance) best = { distance: hit.distance, a: p, b: hit.point };
  }
  for (const p of B) {
    const hit = nearestPointOnPolygon(p, A);
    if (!best || hit.distance < best.distance) best = { distance: hit.distance, a: hit.point, b: p };
  }
  return best;
}

/* 用半平面 nx·x + ny·y <= c 裁凸多边形（Sutherland–Hodgman 的单边版本） */
function clipConvexHalfPlane(poly, nx, ny, c) {
  const out = [];
  const side = (p) => nx * p.x + ny * p.y - c;
  for (let i = 0; i < poly.length; i++) {
    const cur = poly[i], prev = poly[(i + poly.length - 1) % poly.length];
    const sc = side(cur), sp = side(prev);
    if (sc <= 1e-9) {
      if (sp > 1e-9) {
        const t = sp / (sp - sc);
        out.push({ x: prev.x + (cur.x - prev.x) * t, y: prev.y + (cur.y - prev.y) * t });
      }
      out.push(cur);
    } else if (sp <= 1e-9) {
      const t = sp / (sp - sc);
      out.push({ x: prev.x + (cur.x - prev.x) * t, y: prev.y + (cur.y - prev.y) * t });
    }
  }
  return out;
}

/* 线段与凸多边形求交，返回落在多边形内的那一段（用来截出两势力之间的中分线） */
function clipSegmentToConvex(a, b, poly) {
  const dx = b.x - a.x, dy = b.y - a.y;
  let t0 = 0, t1 = 1;
  for (let i = 0; i < poly.length; i++) {
    const c = poly[i], d = poly[(i + 1) % poly.length];
    const ex = d.x - c.x, ey = d.y - c.y;
    const A = ex * dy - ey * dx;                        // cross(边, 线段方向)
    const B = ex * (a.y - c.y) - ey * (a.x - c.x);      // cross(边, 起点 - 边起点)
    if (Math.abs(A) < 1e-12) {                          // 与这条边平行
      if (B < -1e-9) return null;                       // 整段都在外侧
      continue;
    }
    const t = -B / A;
    if (A > 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
  }
  if (t1 - t0 < 1e-9) return null;
  return [
    { x: a.x + dx * t0, y: a.y + dy * t0 },
    { x: a.x + dx * t1, y: a.y + dy * t1 }
  ];
}

/* 找出多边形里正好落在直线 nx·x + ny·y = c 上的那条边（裁剪后新增的中分线边） */
function coplanarEdge(poly, nx, ny, c) {
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    if (Math.abs(nx * p.x + ny * p.y - c) < 1e-6 &&
        Math.abs(nx * q.x + ny * q.y - c) < 1e-6) {
      return [p, q];
    }
  }
  return null;
}

function segmentIntersectionT(a, b, c, d) {
  const rx = b.x - a.x, ry = b.y - a.y;
  const sx = d.x - c.x, sy = d.y - c.y;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-12) return null;
  const qx = c.x - a.x, qy = c.y - a.y;
  const t = (qx * sy - qy * sx) / den;
  const u = (qx * ry - qy * rx) / den;
  if (t < -1e-9 || t > 1 + 1e-9 || u < -1e-9 || u > 1 + 1e-9) return null;
  return Math.max(0, Math.min(1, t));
}

/* 一条线段扣掉若干凸多边形之后剩下的段 —— 虚线边框要跳过被别家分走的部分。
   压在挖块边界上的那一段也算「被分走」：中分线由 influenceSplits 单独画一次。 */
function segmentsOutsideCuts(a, b, cuts) {
  if (!cuts.length) return [[a, b]];
  const dx = b.x - a.x, dy = b.y - a.y;
  const ts = [0, 1];
  for (const cut of cuts) {
    for (let i = 0; i < cut.length; i++) {
      const t = segmentIntersectionT(a, b, cut[i], cut[(i + 1) % cut.length]);
      if (t != null) ts.push(t);
    }
  }
  ts.sort((m, n) => m - n);
  const out = [];
  for (let k = 0; k + 1 < ts.length; k++) {
    if (ts[k + 1] - ts[k] < 1e-9) continue;
    const tm = (ts[k] + ts[k + 1]) / 2;
    const mid = { x: a.x + dx * tm, y: a.y + dy * tm };
    if (cuts.some((cut) => pointInPolygon(mid, cut) || nearestPolygonEdge(mid, cut).distance < 1e-6)) continue;
    out.push([
      { x: a.x + dx * ts[k], y: a.y + dy * ts[k] },
      { x: a.x + dx * ts[k + 1], y: a.y + dy * ts[k + 1] }
    ]);
  }
  return out;
}

/* 影响力范围的基础形状：3 个点以上用凸包外扩，1 个点是圆、2 个点是胶囊 ——
   统一成「连通的星系一起向外扩 r」。没有边境的 1–2 星系势力也照这个算。 */
function influenceShape(anchor, r) {
  if (anchor.length >= 3) return inflateConvexPolygon(anchor, r);
  if (anchor.length === 2) return capsulePolygon(anchor[0], anchor[1], r);
  return circlePolygon(anchor[0].x, anchor[0].y, r);
}

/* 影响力范围：每块领地向外扩张 5 小格（半透明、没有争议斜线，因为那不是实控）。
   两个势力的影响力重叠时，按「离自家领地更近」把重叠对半分：在两侧领地最近点
   连线的中垂线处切开。每家只从自己那块里挖掉「别家那一侧的另家影响力」，所以
   离另一家更远的外圈扩张仍然完整保留（中分线不会把整条外圈切掉）。 */
function buildInfluenceZones(territories) {
  for (const t of territories) {
    t.influence = influenceShape(t.anchor, FACTION_INFLUENCE_RADIUS);
    t.influenceCuts = [];
  }
  const splits = [];   // 两块影响力之间的中分线（共享边，只画一次）
  for (let i = 0; i < territories.length; i++) {
    for (let j = i + 1; j < territories.length; j++) {
      const a = territories[i], b = territories[j];
      if (!convexPolygonsOverlap(a.influence, b.influence)) continue;
      const near = closestPointsBetween(a.anchor, b.anchor);
      if (!near || near.distance < 1e-6) continue;   // 实控领地本身就重叠（争议区）：中分线无意义，不切
      const ux = (near.b.x - near.a.x) / near.distance;
      const uy = (near.b.y - near.a.y) / near.distance;
      const mx = (near.a.x + near.b.x) / 2, my = (near.a.y + near.b.y) / 2;
      const c = ux * mx + uy * my;
      /* a 挖掉「b 那一侧的 b 影响力」，b 挖掉「a 那一侧的 a 影响力」。
         挖块要再和自家影响力求交：只有整块落在自家范围内，evenodd 挖洞才不会挖到外面。 */
      const cutForA = clipPolygon(clipConvexHalfPlane(b.influence, -ux, -uy, -c), a.influence);
      const cutForB = clipPolygon(clipConvexHalfPlane(a.influence, ux, uy, c), b.influence);
      if (cutForA.length >= 3) a.influenceCuts.push(cutForA);
      if (cutForB.length >= 3) b.influenceCuts.push(cutForB);
      const edge = cutForA.length >= 3 ? coplanarEdge(cutForA, ux, uy, c) : null;
      const shared = edge ? clipSegmentToConvex(edge[0], edge[1], a.influence) : null;
      if (shared) splits.push({ a: shared[0], b: shared[1], colors: [a.color, b.color] });
    }
  }
  return splits;
}

function buildFactionTerritories() {
  const byName = new Map();
  for (const sys of STARMAP_DATA) {
    const name = sys.faction || "未标注";
    if (!byName.has(name)) {
      byName.set(name, { name, color: factionColor(name), systems: [] });
    }
    byName.get(name).systems.push(sys);
  }
  const factions = Array.from(byName.values());
  for (const f of factions) {
    f.points = f.systems.map((s) => ({ x: Number(s.x), y: Number(s.y) }));
    f.hull = f.points.length >= 3 ? convexHull(f.points) : null;
    if (f.hull && f.hull.length < 3) f.hull = null;
  }

  const territories = [];
  for (const f of factions) {
    for (const group of factionComponents(f, factions)) {
      /* 锚点 = 这一组星系的凸包（1 个点是点、2 个点是线段）：影响力从它外扩，
         跟有没有边境无关。边境只给 3 个星系以上的组画。 */
      const anchor = ensureCCW(convexHull(group));
      const hasBorder = group.length >= FACTION_MIN_SYSTEMS;
      const polygon = hasBorder ? groupPolygon(group) : null;
      if (hasBorder && (!polygon || polygon.length < 3)) continue;
      territories.push({
        faction: f.name,
        color: f.color,
        anchor,
        polygon: polygon ? ensureCCW(snapFactionBorder(polygon, group)) : null
      });
    }
  }

  const influenceSplits = buildInfluenceZones(territories);

  /* 不同势力的领地重叠 = 冲突：逐个求交，交给斜线层绘制。
     边境可能为了让某颗星落在线上而折进 <1 小格（近似凸），求交误差也在这个量级内。 */
  const conflicts = [];
  for (let i = 0; i < territories.length; i++) {
    for (let j = i + 1; j < territories.length; j++) {
      const a = territories[i], b = territories[j];
      if (a.faction === b.faction || !a.polygon || !b.polygon) continue;
      const inter = clipPolygon(a.polygon, b.polygon);
      if (inter.length >= 3 && Math.abs(polygonSignedArea(inter)) > 0.5) {
        conflicts.push({
          factions: [a.faction, b.faction],
          colors: [a.color, b.color],
          polygon: ensureCCW(inter)
        });
      }
    }
  }
  return { territories, conflicts, influenceSplits };
}

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
  if (!m) return [255, 255, 255];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixRgb(rgb, target, amount) {
  return [
    Math.round(rgb[0] + (target[0] - rgb[0]) * amount),
    Math.round(rgb[1] + (target[1] - rgb[1]) * amount),
    Math.round(rgb[2] + (target[2] - rgb[2]) * amount)
  ];
}

function mixWithWhite(hex, amount) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
  if (!m) return hex || "#fff";
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const mix = (v) => Math.round(v + (255 - v) * amount);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

function territoryPath(poly) {
  ctx.beginPath();
  for (let i = 0; i < poly.length; i++) {
    const p = worldToPixel(poly[i].x, poly[i].y);
    if (i === 0) ctx.moveTo(p.px, p.py);
    else ctx.lineTo(p.px, p.py);
  }
  ctx.closePath();
}

/* 再追加一个子路径（不重新 beginPath）：影响力填充靠 evenodd 把「已分给别家的半块」挖掉 */
function appendPolygonPath(poly) {
  for (let i = 0; i < poly.length; i++) {
    const p = worldToPixel(poly[i].x, poly[i].y);
    if (i === 0) ctx.moveTo(p.px, p.py);
    else ctx.lineTo(p.px, p.py);
  }
  ctx.closePath();
}

function strokeWorldSegment(a, b) {
  const p = worldToPixel(a.x, a.y), q = worldToPixel(b.x, b.y);
  ctx.beginPath();
  ctx.moveTo(p.px, p.py);
  ctx.lineTo(q.px, q.py);
  ctx.stroke();
}

/* 冲突斜线：两势力代表色交替的 45°，像工程上的警告条纹 */
function conflictPattern(colors) {
  const size = 14;
  const tile = document.createElement("canvas");
  tile.width = size;
  tile.height = size;
  const g = tile.getContext("2d");
  g.fillStyle = colors[0];
  g.fillRect(0, 0, size, size);
  g.strokeStyle = colors[1];
  g.lineWidth = size / (2 * Math.SQRT2);
  for (let x = -size; x <= size * 2; x += size) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + size, size);
    g.stroke();
  }
  return ctx.createPattern(tile, "repeat");
}

function drawFactionTerritories() {
  if (!factionTerritories) factionTerritories = buildFactionTerritories();
  const { territories, conflicts, influenceSplits } = factionTerritories;

  /* 影响力范围铺在最底下：同势力色低透明度填充 + 比实控更细更淡的实线边界。
     两块影响力重叠的地方按中分线各留一半：填充用 evenodd 规则把「别家那半」挖掉。 */
  for (const t of territories) {
    if (!t.influence || t.influence.length < 3) continue;
    ctx.beginPath();
    appendPolygonPath(t.influence);
    for (const cut of t.influenceCuts) appendPolygonPath(cut);
    ctx.globalAlpha = FACTION_INFLUENCE_FILL * factionMix;
    ctx.fillStyle = t.color;
    ctx.fill("evenodd");
    ctx.globalAlpha = 1;
  }

  /* 影响力边线：实线，但比实控边境更细、更淡 */
  ctx.lineWidth = FACTION_INFLUENCE_WIDTH;
  ctx.globalAlpha = FACTION_INFLUENCE_EDGE * factionMix;
  for (const t of territories) {
    ctx.strokeStyle = mixWithWhite(t.color, 0.4);
    for (let i = 0; i < t.influence.length; i++) {
      const a = t.influence[i], b = t.influence[(i + 1) % t.influence.length];
      for (const [p, q] of segmentsOutsideCuts(a, b, t.influenceCuts)) strokeWorldSegment(p, q);
    }
  }
  /* 两块影响力之间的中分线：两家代表色的混合，实线，只画一次 */
  for (const s of influenceSplits) {
    const rgb = mixRgb(hexToRgb(s.colors[0]), hexToRgb(s.colors[1]), 0.5);
    ctx.strokeStyle = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
    strokeWorldSegment(s.a, s.b);
  }
  ctx.globalAlpha = 1;

  for (const t of territories) {
    if (!t.polygon) continue;
    territoryPath(t.polygon);
    ctx.globalAlpha = 0.5 * factionMix;
    ctx.fillStyle = t.color;
    ctx.fill();
    ctx.globalAlpha = factionMix;
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = mixWithWhite(t.color, 0.45);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  for (const c of conflicts) {
    if (!c.pattern) c.pattern = conflictPattern(c.colors);
    territoryPath(c.polygon);
    ctx.globalAlpha = factionMix;
    ctx.fillStyle = c.pattern;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

// ── 绘制星图（使用动画插值） ──
function drawStarMap() {
  const { w, h } = getCanvasScale();
  /* 全面浏览这一档比例尺太小，名字会挤成一团，只画星点 */
  const zoomNow = window.SSS_COORD ? window.SSS_COORD.zoom() : 1;
  const showLabels = zoomNow >= 0.15;
  ctx.clearRect(0, 0, w, h);

  /* 领地画在星点之下：填充 50% + 不透明外框，冲突区再盖一层斜线。
     透明度跟 factionMix 一起缓动，切换滤镜时不会硬闪。 */
  if (factionMix > 0.001) drawFactionTerritories();

  for (const sys of STARMAP_DATA) {
    const s = animState[sys.id];
    const { px, py } = systemPixel(sys, w, h);
    const isActive = (selectedId === sys.id || hoveredId === sys.id);
    /* 势力范围滤镜的强度由 factionMix 缓动：星点 / 光晕 / 外圈在常规色和势力色之间插值；
       名称与选中 / 悬停的高亮同色（统一高亮）。 */
    const factionRgb = hexToRgb(factionColor(sys.faction));
    const factionWeight = factionMix;

    // ── 光晕 ──
    const glowRadius = 18;
    const normalGlow = [s.glowR, s.glowG, s.glowB];
    const factionGlow = mixRgb(factionRgb, [255, 255, 255], 0.15);
    const glowRgb = mixRgb(normalGlow, factionGlow, factionWeight);
    const glowColor = `rgba(${Math.round(glowRgb[0])},${Math.round(glowRgb[1])},${Math.round(glowRgb[2])},${s.glowAlpha})`;
    const gradient = ctx.createRadialGradient(px, py, 0, px, py, glowRadius);
    gradient.addColorStop(0, glowColor);
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(px, py, glowRadius, 0, Math.PI * 2);
    ctx.fill();

    // ── 星点 ──
    // 常规：默认近白 #F2F6FF / 激活奶油金 #FFE8BE；势力范围：势力色的提亮版
    const lift = selectedId === sys.id ? 0.75 : hoveredId === sys.id ? 0.58 : 0.38;
    const normalDot = isActive ? [255, 232, 190] : [242, 246, 255];
    const factionDot = mixRgb(factionRgb, [255, 255, 255], lift);
    const dot = mixRgb(normalDot, factionDot, factionWeight);
    // 透明度由 dotBrightness 控制，0→全透明，1→不透明
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${dot[0]},${dot[1]},${dot[2]},${s.dotBrightness})`;
    ctx.fill();

    // ── 选中时外圈（常规为 #FFD696；势力范围用同势力色的浅色） ──
    if (selectedId === sys.id) {
      const normalRing = [255, 214, 150];
      const factionRing = mixRgb(factionRgb, [255, 255, 255], 0.62);
      const ringRgb = mixRgb(normalRing, factionRing, factionWeight);
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${ringRgb[0]}, ${ringRgb[1]}, ${ringRgb[2]},${s.glowAlpha * 1.2})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // ── 名称标签 ──
    // 势力范围下与选中 / 悬停的高亮同色（同一个提亮档），常规模式用奶油色
    const normalLabel = isActive ? [255, 230, 180] : [206, 220, 255];
    let labelRgb = normalLabel;
    if (factionMix > 0.001) {
      const labelLift = selectedId === sys.id ? 0.75 : hoveredId === sys.id ? 0.58 : 0.38;
      const factionLabel = mixRgb(factionRgb, [255, 255, 255], labelLift);
      labelRgb = mixRgb(normalLabel, factionLabel, factionMix);
    }
    const nR = labelRgb[0];
    const nG = labelRgb[1];
    const nB = labelRgb[2];
    if (showLabels) {
      ctx.fillStyle = `rgba(${nR},${nG},${nB},${s.nameBrightness})`;
      /* 星名用更纱黑体（全站正文字面）；带上回退族，字体还没就位时也不至于是别的字体 */
      ctx.font = '15px "Sarasa", "Sarasa Gothic SC", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(sys.name, px, py - 14);
    }
  }
  updateEdgeArrow();
}

/* ── 选中星系不在视野里：指向它的边缘箭头 ── */
/* 箭头只在可见时进键盘焦点顺序；不可见时从 tab 链里摘掉，避免"摸黑"聚焦 */
function setEdgeArrowVisible(arrow, visible) {
  arrow.classList.toggle("is-on", visible);
  arrow.tabIndex = visible ? 0 : -1;
  arrow.setAttribute("aria-hidden", visible ? "false" : "true");
  /* 键盘触发后箭头会随居中一起隐藏：别把焦点留在一个看不见的按钮上 */
  if (!visible && document.activeElement === arrow) arrow.blur();
}

function updateEdgeArrow() {
  const arrow = document.getElementById("starmap-edge-arrow");
  if (!arrow) return;
  if (overviewMode) { setEdgeArrowVisible(arrow, false); return; }
  if (!selectedId) { setEdgeArrowVisible(arrow, false); return; }

  const sys = STARMAP_DATA.find((s) => s.id === selectedId);
  if (!sys) { setEdgeArrowVisible(arrow, false); return; }

  const { w, h } = getCanvasScale();
  const p = systemPixel(sys, w, h);

  /* 可见地图区域的右边界：信息栏展开时 = 面板左边缘，收起时 = 画布右缘 */
  let mapRight = w;
  const panel = document.querySelector(".starmap-right");
  if (panel) {
    const r = panel.getBoundingClientRect();
    if (r.left > 0 && r.left < w) mapRight = Math.min(mapRight, r.left);
  }

  /* 已经在视野里就不显示 */
  if (p.px >= 0 && p.px <= mapRight && p.py >= 0 && p.py <= h) {
    setEdgeArrowVisible(arrow, false);
    return;
  }

  /* 内缩留出面板把手的位置（把手在边界外 34px 以内） */
  const pad = 52;
  const left = pad, top = pad;
  const right = Math.max(left + 1, mapRight - pad);
  const bottom = h - pad;
  const cx = w / 2, cy = h / 2;           // 当前视角中点
  const dx = p.px - cx, dy = p.py - cy;

  if (!dx && !dy) { setEdgeArrowVisible(arrow, false); return; }

  /* 中点 → 星系 的射线与可见区域求交 */
  const tx = dx > 0 ? (right - cx) / dx : dx < 0 ? (left - cx) / dx : Infinity;
  const ty = dy > 0 ? (bottom - cy) / dy : dy < 0 ? (top - cy) / dy : Infinity;
  const t = Math.min(tx, ty);
  if (!isFinite(t) || t <= 0) { setEdgeArrowVisible(arrow, false); return; }

  const ax = cx + dx * t;
  const ay = cy + dy * t;
  arrow.style.left = ax + "px";
  arrow.style.top = ay + "px";
  arrow.style.transform =
    "translate(-50%, -50%) rotate(" + Math.atan2(dy, dx) + "rad)";
  setEdgeArrowVisible(arrow, true);
}
window.SSS_UPDATE_EDGE_ARROW = updateEdgeArrow;

/* 点边缘箭头：把选中的星系平移到视野中心。
   只平移、比例尺不变；缓动直接用 SSS_COORD.panTo，
   与「搜索定位 / 回到默认」是同一条 RESET_MS 指数趋近。 */
function centerSelectedSystem() {
  if (overviewMode || !selectedId) return;
  const C = window.SSS_COORD;
  const sys = STARMAP_DATA.find((s) => s.id === selectedId);
  if (!C || !sys) return;
  const cell = C.cell();
  C.panTo(C.w() / 2 - Number(sys.x) * cell, C.h() / 2 - Number(sys.y) * cell);
}

const edgeArrowBtn = document.getElementById("starmap-edge-arrow");
if (edgeArrowBtn) {
  edgeArrowBtn.addEventListener("click", centerSelectedSystem);
  edgeArrowBtn.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      centerSelectedSystem();
    }
  });
}

// ── 点击检测 ──
function getSystemAt(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const mx = clientX - rect.left;
  const my = clientY - rect.top;
  const { w, h } = getCanvasScale();

  for (const sys of STARMAP_DATA) {
    const { px, py } = systemPixel(sys, w, h);
    const dx = mx - px;
    const dy = my - py;
    if (dx * dx + dy * dy < 324) {
      return sys;
    }
  }
  return null;
}

// ── 更新右侧信息 ──
function renderSystemInfo(system, isInitial = false) {
  clearTimeout(fadeTimer);

  if (isInitial) {
    // ── 首次加载：直接渲染 ──
    /* 标题跟着内容一起定：未选中 = NOTICE，选中 = SYSTEM INFO */
    infoContainer.classList.toggle('is-selected', !!system);
    document.querySelectorAll('.system-list-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.id === system?.id);
    });

    if (!system) {
      infoContainer.innerHTML = `
        <div class="empty-info">
          <p>Starmap®OS Archive Dept. Ver.9.2</p>
          <p>检测到本地数据损坏</p>
          <p>在下次连接至星域网时将会自动修复</p>
        </div>
      `;
    } else {
      infoContainer.innerHTML = `
        <div id="system-info-body">
          <h2 class="system-name">${system.name}</h2>
          <p class="system-name-en">${system.nameEn}</p>
          <div class="system-info-divider"></div>
          <p class="system-description">${system.description}</p>
        </div>
        <br>
        <div class="system-info-details">
          <div class="system-info-grid">
            <div class="info-item">
              <div class="label">恒星数量</div>
              <div class="value">${system.starCount}</div>
            </div>
            <div class="info-item">
              <div class="label">行星数量</div>
              <div class="value">${system.planets}</div>
            </div>
            <div class="info-item">
              <div class="label">恒星类型</div>
              <div class="value">${system.starType}</div>
            </div>
            <div class="info-item">
              <div class="label">开发程度</div>
              <div class="value">${system.developmentLevel}</div>
            </div>
          </div>
        </div>
      `;
    }
    infoContainer.style.opacity = '1';
    return;
  }

  // ── 非首次 ──
  const body = document.getElementById('system-info-body');

  if (!system) {
    // 场景1：选中 → 未选中（整体淡出淡入）
    if (!body) return; // 已经是空状态，跳过

    infoContainer.style.opacity = '0';
    fadeTimer = setTimeout(() => {
      document.querySelectorAll('.system-list-btn').forEach((btn) => {
        btn.classList.remove('active');
      });
      infoContainer.classList.remove('is-selected');
      infoContainer.innerHTML = `
        <div class="empty-info">
          <p>Starmap®OS Archive Dept. Ver.9.2</p>
          <p>检测到本地数据损坏</p>
          <p>在下次连接至星域网时将会自动修复</p>
        </div>
      `;
      infoContainer.style.opacity = '1';
    }, 100);
    return;
  }

  if (!body) {
    // 场景2：未选中 → 选中（整体淡出淡入）
    infoContainer.style.opacity = '0';
    fadeTimer = setTimeout(() => {
      document.querySelectorAll('.system-list-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.id === system.id);
      });
      infoContainer.classList.add('is-selected');
      infoContainer.innerHTML = `
        <div id="system-info-body">
          <h2 class="system-name">${system.name}</h2>
          <p class="system-name-en">${system.nameEn}</p>
          <div class="system-info-divider"></div>
          <p class="system-description">${system.description}</p>
        </div>
        <br>
        <div class="system-info-details">
          <div class="system-info-grid">
            <div class="info-item">
              <div class="label">恒星数量</div>
              <div class="value">${system.starCount}</div>
            </div>
            <div class="info-item">
              <div class="label">行星数量</div>
              <div class="value">${system.planets}</div>
            </div>
            <div class="info-item">
              <div class="label">恒星类型</div>
              <div class="value">${system.starType}</div>
            </div>
            <div class="info-item">
              <div class="label">开发程度</div>
              <div class="value">${system.developmentLevel}</div>
            </div>
          </div>
        </div>
      `;
      infoContainer.style.opacity = '1';
    }, 250);
    return;
  }

  // 场景3：选中A → 选中B（文字级 fading，保持原有行为）
  document.querySelectorAll('.system-list-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.id === system.id);
  });

  const name = body.querySelector('.system-name');
  const nameEn = body.querySelector('.system-name-en');
  const description = body.querySelector('.system-description');
  const values = infoContainer.querySelectorAll('.info-item .value');

  name.classList.add('fading');
  nameEn.classList.add('fading');
  description.classList.add('fading');
  values.forEach(v => v.classList.add('fading'));

  fadeTimer = setTimeout(() => {
    name.textContent = system.name;
    nameEn.textContent = system.nameEn;
    description.textContent = system.description;

    const [starCount, planets, starType, developmentLevel] = values;
    starCount.textContent      = system.starCount;
    planets.textContent        = system.planets;
    starType.textContent       = system.starType;
    developmentLevel.textContent = system.developmentLevel;

    name.classList.remove('fading');
    nameEn.classList.remove('fading');
    description.classList.remove('fading');
    values.forEach(v => v.classList.remove('fading'));
  }, 200);
}


// ── 选中星系 ──
function selectSystem(system) {
  const newId = system ? system.id : null;

  // 前后都是空选中，不需要更新信息面板
  if (newId === selectedId) return;   // ← 同一星系重复点击也顺手过滤掉了

  selectedId = newId;
  renderSystemInfo(system);
  startAnimation();
}

// ── 鼠标悬停 ──
function handleMouseMove(e) {
  /* 全面浏览：星系一律不高亮 —— 这一屏是"看全局"，鼠标划过任何一颗都不该有反馈
     （进入全面浏览时 hoveredId 已经被清掉，这里再兜一次手势进来时的残留高亮）。 */
  if (overviewMode) {
    if (hoveredId !== null) {
      hoveredId = null;
      startAnimation();
    }
    return;
  }
  const sys = getSystemAt(e.clientX, e.clientY);
  const newId = sys ? sys.id : null;
  if (newId !== hoveredId) {
    hoveredId = newId;
    startAnimation();
  }
}

function handleMouseLeave() {
  if (hoveredId !== null) {
    hoveredId = null;
    startAnimation();
  }
}

canvas.addEventListener("mousemove", handleMouseMove);
canvas.addEventListener("mouseleave", handleMouseLeave);
canvas.addEventListener("click", (e) => {
  /* 全面浏览：点地图任意位置 = 以该点为新中心退出 */
  if (overviewMode) {
    exitOverviewAt(e.clientX, e.clientY);
    dragMoved = false;
    return;
  }
  // 拖动过画布时不触发选中
  if (dragMoved) { dragMoved = false; return; }
  const sys = getSystemAt(e.clientX, e.clientY);
  selectSystem(sys);
});

window.addEventListener("resize", scheduleResize);

// ── 缩放与平移 ──
// 坐标纸与星系共用同一套变换，所以缩放时两者的相对位置始终对齐。
// 缩放通过左侧的比例尺滑块与放大 / 缩小 / 回到默认三个按钮操作
//（滑块即时生效、按钮带缓动，两者始终互相同步；默认比例尺既非最大也非最小）。
let dragMoved = false;
let dragFrom = null;

/* 拖动期间的光标状态：挂在 <html> 上，由 CSS 强制整页 grabbing。
   ！不能只靠 #starmap-canvas:active —— 指针拖出画布（哪怕已经 pointer capture）
   时 :active 会失效，光标会在拖动中途掉回默认箭头；用类才能保证按住期间不跳。 */
function setPanning(on) {
  document.documentElement.classList.toggle("is-starmap-panning", !!on);
}

const zoomInBtn = document.getElementById("zoom-in");
const zoomOutBtn = document.getElementById("zoom-out");
const zoomResetBtn = document.getElementById("zoom-reset");
const zoomSlider = document.getElementById("zoom-slider");

/* ── 比例尺滑块 ──
   方向与按钮一致：滑块夹在「−」和「+」之间，
   向左拖 = 缩小（同左侧「−」），向右拖 = 放大（同右侧「+」）。
   映射分两段、各自等比（0..1 线性拖动 = 比例尺按倍数变化），
   于是「默认比例尺」永远落在滑轨正中：左半段从最小到默认，右半段从默认到最大。
   注意不能用「整条等比」，那样默认比例尺会偏左（0.25~1.45 时落在 0.39 处）；
   也不适合用线性，线性时越靠缩小端同样的拖动距离带来的视野变化越大。
   不显示数值：滑块位置本身就是当前比例尺。 */
function zoomFromSliderPos(t, min, max, def) {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped <= 0.5) {
    if (!(def > min)) return min;                        // 退化保护
    return min * Math.pow(def / min, clamped * 2);        // 0 → min，0.5 → def
  }
  if (!(max > def)) return def;
  return def * Math.pow(max / def, (clamped - 0.5) * 2);  // 0.5 → def，1 → max
}

function sliderPosFromZoom(z, min, max, def) {
  let t;
  if (z <= def) {
    t = def > min ? 0.5 * (Math.log(z / min) / Math.log(def / min)) : 0;
  } else {
    t = max > def ? 0.5 + 0.5 * (Math.log(z / def) / Math.log(max / def)) : 1;
  }
  return Math.max(0, Math.min(1, t));
}

function syncZoomSlider() {
  const C = window.SSS_COORD;
  if (!zoomSlider || !C) return;
  const { min, max, def } = C.limits();
  zoomSlider.value = String(sliderPosFromZoom(C.zoom(), min, max, def));
}

if (zoomSlider && window.SSS_COORD) {
  const { min, max, def } = window.SSS_COORD.limits();
  zoomSlider.min = "0";
  zoomSlider.max = "1";
  zoomSlider.step = "0.01";
  syncZoomSlider();

  zoomSlider.addEventListener("input", () => {
    const C = window.SSS_COORD;
    if (!C) return;
    stopWheelZoom();                       // 滑块接管视角
    const lim = C.limits();
    // 滑块用即时缩放（不走缓动），拖动才跟手
    C.setView(zoomFromSliderPos(parseFloat(zoomSlider.value), lim.min, lim.max, lim.def));
  });
}

/* 按钮按下时的金色渐变反馈：pointerdown 点亮，pointerup / 离开后再淡出 */
function bindZoomButton(btn, action) {
  if (!btn) return;
  const light = () => btn.classList.add("is-active");
  const unlight = () => btn.classList.remove("is-active");
  btn.addEventListener("pointerdown", light);
  btn.addEventListener("pointerup", unlight);
  btn.addEventListener("pointerleave", unlight);
  btn.addEventListener("pointercancel", unlight);
  btn.addEventListener("click", () => {
    light();
    clearTimeout(btn._flashTimer);
    btn._flashTimer = setTimeout(unlight, 240);
    action();
  });
}

function syncZoomUI() {
  const C = window.SSS_COORD;
  if (!C) return;
  if (overviewMode) {
    /* 全面浏览：缩放全部禁用，滑块位置仍跟着当前（缩小后的）比例尺 */
    if (zoomInBtn) zoomInBtn.disabled = true;
    if (zoomOutBtn) zoomOutBtn.disabled = true;
    if (zoomResetBtn) zoomResetBtn.disabled = true;
    if (zoomSlider) zoomSlider.disabled = true;
    syncZoomSlider();
    return;
  }
  if (zoomInBtn) zoomInBtn.disabled = !C.canZoomIn();
  if (zoomOutBtn) zoomOutBtn.disabled = !C.canZoomOut();
  if (zoomSlider) zoomSlider.disabled = false;
  /* 已经回到默认比例尺、且原点正好落在视口中心时，默认按钮置灰 */
  if (zoomResetBtn) {
    const def = C.limits().def;
    const pan = C.pan();
    const centered =
      Math.abs(pan[0] - C.w() / 2) < 0.5 && Math.abs(pan[1] - C.h() / 2) < 0.5;
    zoomResetBtn.disabled = Math.abs(C.zoom() - def) < 1e-6 && centered;
  }
  /* 滑块跟着比例尺走：缩放动画每一帧都会走到这里 */
  syncZoomSlider();
}

bindZoomButton(zoomInBtn, () => { stopWheelZoom(); if (window.SSS_COORD) window.SSS_COORD.zoomIn(); });
bindZoomButton(zoomOutBtn, () => { stopWheelZoom(); if (window.SSS_COORD) window.SSS_COORD.zoomOut(); });
bindZoomButton(zoomResetBtn, () => { stopWheelZoom(); if (window.SSS_COORD) window.SSS_COORD.reset(); });

/* ── 全面浏览 ──
   缩到能看见全部星系（比 ZOOM_MIN 还小，走 setViewRaw 绕过夹取）；
   进入 / 退出用和「回到默认」同一套指数缓动（RESET_MS ≈ 0.1s 时间常数）。
   期间禁用缩放 / 拖动 / 星系点击，信息栏淡出；点地图任意位置、再按一次按钮、
   或通过搜索选中星系都会退出。 */
const overviewBtn = document.getElementById("overview-btn");
const overviewLayout = document.querySelector(".starmap-layout");
let preOverviewView = null;      // 进入前的 { z, x, y }
let overviewRaf = 0;

function overviewFit() {
  const C = window.SSS_COORD;
  if (!C) return null;
  const { w, h } = getCanvasScale();
  const base = C.base();
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const s of STARMAP_DATA) {
    const x = Number(s.x), y = Number(s.y);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const padX = 80, padY = 80;
  const spanX = Math.max(1, (maxX - minX) * base);
  const spanY = Math.max(1, (maxY - minY) * base);
  const z = Math.max(0.005, Math.min(
    (w - padX * 2) / spanX,
    (h - padY * 2) / spanY,
    C.limits().max
  ));
  const cell = base * z;
  return {
    z,
    panX: w / 2 - ((minX + maxX) / 2) * cell,
    panY: h / 2 - ((minY + maxY) / 2) * cell
  };
}

/* 视角缓动：与 background 的 RESET_MS 同一套指数趋近（tau≈0.1s），
   但用 setViewRaw 写入，所以能缩到 ZOOM_MIN 以下 */
function flyView(zT, xT, yT, done) {
  const C = window.SSS_COORD;
  if (!C) { if (done) done(); return; }
  if (overviewRaf) cancelAnimationFrame(overviewRaf);
  const z0 = C.zoom();
  const p0 = C.pan();
  const tau = 0.1;                 // RESET_MS 320ms / 3.2 / 1000
  let last = performance.now();
  let z = z0, x = p0[0], y = p0[1];

  function step(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const k = 1 - Math.exp(-dt / tau);
    z += (zT - z) * k;
    x += (xT - x) * k;
    y += (yT - y) * k;
    C.setViewRaw(z, x, y);
    if (Math.abs(zT - z) > 0.0005 || Math.abs(xT - x) > 1.5 || Math.abs(yT - y) > 1.5) {
      overviewRaf = requestAnimationFrame(step);
    } else {
      C.setViewRaw(zT, xT, yT);
      overviewRaf = 0;
      if (done) done();
    }
  }
  overviewRaf = requestAnimationFrame(step);
}

function enterOverview() {
  if (overviewMode) return;
  const C = window.SSS_COORD;
  const fit = overviewFit();
  if (!C || !fit) return;

  preOverviewView = { z: C.zoom(), x: C.pan()[0], y: C.pan()[1] };
  overviewMode = true;
  /* 全面浏览里不做悬停高亮：进来时把正被指着的那个清掉，
     否则它会一直亮着（光标停在星系上按的按钮） */
  hoveredId = null;
  stopWheelZoom();
  dragFrom = null;
  setPanning(false);
  dragMoved = false;
  overviewLayout.classList.add("is-overview");
  if (overviewBtn) overviewBtn.classList.add("is-on");
  syncZoomUI();
  updateEdgeArrow();
  flyView(fit.z, fit.panX, fit.panY);
}

/* 退出：先切回普通状态，再把视角缓动到目标 */
function leaveOverview(zT, xT, yT) {
  if (!overviewMode) return;
  overviewMode = false;
  overviewLayout.classList.remove("is-overview");
  if (overviewBtn) overviewBtn.classList.remove("is-on");
  dragMoved = false;
  syncZoomUI();
  flyView(zT, xT, yT, function () { updateEdgeArrow(); });
  updateEdgeArrow();
}

/* 点地图：点击点为新的中心，比例尺回到正常最小值 */
function exitOverviewAt(clientX, clientY) {
  const C = window.SSS_COORD;
  if (!C) return;
  const lim = C.limits();
  const pan = C.pan();
  const cellOld = C.cell();
  const gx = (clientX - pan[0]) / cellOld;
  const gy = (clientY - pan[1]) / cellOld;
  const cellNew = C.base() * lim.min;
  leaveOverview(lim.min, C.w() / 2 - gx * cellNew, C.h() / 2 - gy * cellNew);
}

/* 再按一次按钮：回到进入前的视角 */
function exitOverviewToSaved() {
  if (!preOverviewView) return;
  leaveOverview(preOverviewView.z, preOverviewView.x, preOverviewView.y);
}

/* 搜索选中：退出全面浏览，并用进入前的比例尺把选中星系移到中心 */
function exitOverviewForSystem(sys) {
  const C = window.SSS_COORD;
  if (!C) return;
  const z = preOverviewView ? preOverviewView.z : C.zoom();
  const cell = C.base() * z;
  leaveOverview(z, C.w() / 2 - Number(sys.x) * cell, C.h() / 2 - Number(sys.y) * cell);
}

if (overviewBtn) {
  overviewBtn.addEventListener("click", function () {
    if (overviewMode) exitOverviewToSaved();
    else enterOverview();
  });
}

/* 退出星图：信息栏右上角的 ×（跟着面板一起进出） */
const panelExitBtn = document.getElementById("starmap-panel-exit");
if (panelExitBtn) {
  panelExitBtn.addEventListener("click", function () {
    location.href = "../";
  });
}

/* ── 鼠标滚轮缩放 ──
   向上滚 = 放大、向下滚 = 缩小（与按钮方向一致），并且锚定在鼠标位置：
   指针底下的那个点在缩放过程中一直停在原地，像地图一样"指着哪儿就往哪儿放大"。
   滚轮事件是离散的（一格上百像素），直接改比例尺会一格一跳，所以这里
   每个事件只更新"目标比例尺"，再由每帧的缓动去逼近（时间常数 70ms 左右），
   鼠标滚轮与触控板都因此变成连续滑动而不是硬跳。 */
const WHEEL_SENS = 0.0016;     // 每像素滚动的缩放指数（120px 一格 ≈ 1.21×）
const WHEEL_TAU = 0.07;        // 缓动时间常数（秒）：约 3τ ≈ 0.2s 到位
const WHEEL_EPS = 0.0008;      // 比例尺收敛阈值

let wheelTarget = null;        // 目标比例尺（null = 不在滚轮缩放中）
let wheelAnchor = null;        // { x, y, gx, gy }：锚点屏幕位置 + 该处的内容坐标
let wheelRaf = 0;
let wheelLast = 0;

function normalizeWheel(e) {
  let d = e.deltaY;
  if (e.deltaMode === 1) d *= 16;                        // 以"行"为单位
  else if (e.deltaMode === 2) d *= window.innerHeight;   // 以"页"为单位
  return d;
}

/* 其它操作（按钮 / 滑块 / 拖动）接管视角时，先停掉滚轮缓动，避免两边互相拉 */
function stopWheelZoom() {
  if (wheelRaf) cancelAnimationFrame(wheelRaf);
  wheelRaf = 0;
  wheelLast = 0;
  wheelTarget = null;
  wheelAnchor = null;
}

function wheelStep(now) {
  wheelRaf = 0;
  const C = window.SSS_COORD;
  if (!C || wheelTarget == null || !wheelAnchor) return;

  const dtSec = wheelLast ? Math.min(0.05, (now - wheelLast) / 1000) : 1 / 60;
  wheelLast = now;

  const current = C.zoom();
  const diff = wheelTarget - current;
  const done = Math.abs(diff) < WHEEL_EPS;
  const next = done ? wheelTarget : current + diff * (1 - Math.exp(-dtSec / WHEEL_TAU));

  /* 锚点不动：锚点处的内容点在屏幕上保持同一像素位置，
     于是每帧只需按当前比例尺反推原点位置 */
  const unit = C.base() * next;
  C.setView(next, wheelAnchor.x - wheelAnchor.gx * unit, wheelAnchor.y - wheelAnchor.gy * unit);

  if (done) {
    wheelLast = 0;
    wheelTarget = null;
    wheelAnchor = null;
    return;
  }
  wheelRaf = requestAnimationFrame(wheelStep);
}

canvas.addEventListener("wheel", (e) => {
  if (overviewMode) { e.preventDefault(); return; }
  const C = window.SSS_COORD;
  if (!C) return;
  /* 触控板双指捏合会带 ctrlKey：交还给浏览器做页面缩放，不抢这个手势 */
  if (e.ctrlKey) return;
  e.preventDefault();                                    // 星图区域不跟随页面滚动

  const { min, max } = C.limits();
  const from = wheelTarget == null ? C.zoom() : wheelTarget;
  wheelTarget = Math.min(max, Math.max(min, from * Math.exp(-normalizeWheel(e) * WHEEL_SENS)));

  /* 锚点按"当前实际视角"换算，所以中途移动鼠标再滚也依然锚得住 */
  const pan = C.pan();
  const unit = C.base() * C.zoom();
  wheelAnchor = {
    x: e.clientX,
    y: e.clientY,
    gx: (e.clientX - pan[0]) / unit,
    gy: (e.clientY - pan[1]) / unit
  };

  if (!wheelRaf) {
    wheelLast = 0;
    wheelRaf = requestAnimationFrame(wheelStep);
  }
}, { passive: false });

canvas.addEventListener("pointerdown", (e) => {
  if (!window.SSS_COORD) return;
  if (overviewMode) return;                // 全面浏览：不拖动、不捏合，只等一次点击
  if (e.pointerType === "touch") {
    touchPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touchPts.size >= 2) { startPinch(); return; }
  }
  stopWheelZoom();                         // 拖动接管视角
  dragFrom = { x: e.clientX, y: e.clientY };
  dragMoved = false;
  if (e.pointerType !== "touch") setPanning(true);   // 触摸没有光标，不用挂这个类
  /* 合成事件（没有真实指针）调用会抛 NotFoundError，这里容错处理 */
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch (err) { /* 忽略 */ }
});

canvas.addEventListener("pointermove", (e) => {
  const C = window.SSS_COORD;
  if (!C) return;
  if (overviewMode) return;

  /* 双指捏合：以两指中点为锚点缩放（手指底下的格点保持不动） */
  if (e.pointerType === "touch" && touchPts.has(e.pointerId)) {
    touchPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinchFrom && touchPts.size >= 2) {
      movePinch();
      return;
    }
  }

  if (!dragFrom) return;
  /* 鼠标已经松开（在画布外松开、丢了 pointerup）：别继续跟着鼠标平移 */
  if (e.pointerType !== "touch" && e.buttons === 0) { dragFrom = null; setPanning(false); return; }
  const dx = e.clientX - dragFrom.x;
  const dy = e.clientY - dragFrom.y;
  if (Math.abs(dx) + Math.abs(dy) < 2) return;
  dragMoved = true;
  dragFrom = { x: e.clientX, y: e.clientY };
  C.panBy(dx, dy);
  drawStarMap();
});

canvas.addEventListener("pointerup", (e) => {
  endTouch(e);
  dragFrom = null;
  setPanning(false);
  if (canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) {
    canvas.releasePointerCapture(e.pointerId);
  }
});

/* 捕获丢了 / 指针被取消：一定结束拖动，否则地图会"黏"在鼠标上继续走 */
canvas.addEventListener("lostpointercapture", () => {
  dragFrom = null;
  setPanning(false);
});
window.addEventListener("blur", () => {
  dragFrom = null;
  setPanning(false);
});

canvas.addEventListener("pointercancel", (e) => {
  endTouch(e);
  dragFrom = null;
  setPanning(false);
});

/* ── 触摸：双指捏合缩放（移动端） ──
   单指拖动沿用上面的平移；检测到第二根手指就切到捏合：
   记录两指中点下方的格坐标，缩放时让那个格点始终留在手指中点下面。 */
const touchPts = new Map();
let pinchFrom = null;

function pinchDistance() {
  const pts = Array.from(touchPts.values());
  return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
}

function pinchMid() {
  const pts = Array.from(touchPts.values());
  return { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
}

function startPinch() {
  const C = window.SSS_COORD;
  if (!C || touchPts.size < 2) return;
  stopWheelZoom();
  const mid = pinchMid();
  const pan = C.pan();
  const cell = C.cell();
  pinchFrom = {
    dist: Math.max(1, pinchDistance()),
    zoom: C.zoom(),
    gx: (mid.x - pan[0]) / cell,
    gy: (mid.y - pan[1]) / cell
  };
  dragFrom = null;      // 别同时单指平移
  setPanning(false);
  dragMoved = true;     // 捏合之后不要触发选中
}

function movePinch() {
  const C = window.SSS_COORD;
  if (!C || !pinchFrom) return;
  const limits = C.limits();
  const scale = pinchDistance() / pinchFrom.dist;
  const z = Math.max(limits.min, Math.min(limits.max, pinchFrom.zoom * scale));
  const mid = pinchMid();
  const cell = (C.cell() / C.zoom()) * z;      // 新比例尺下一个小格的像素
  C.setView(z, mid.x - pinchFrom.gx * cell, mid.y - pinchFrom.gy * cell);
  drawStarMap();
}

function endTouch(e) {
  if (!e || e.pointerType !== "touch") return;
  touchPts.delete(e.pointerId);
  if (touchPts.size < 2) {
    pinchFrom = null;
    const rest = Array.from(touchPts.values())[0];
    dragFrom = rest ? { x: rest.x, y: rest.y } : null;   // 还剩一根手指就继续平移
  }
}

// 背景网格重绘后同步重画星图，并刷新按钮状态
window.SSS_ON_ZOOM = function () {
  if (canvas && canvas.width) drawStarMap();
  syncZoomUI();
};

/* ── 星系搜索 ──
   控制条最右边的搜索框：输入中文名或英文名筛选星系，
   结果列表浮在输入框上方；↑↓ 选择、Enter 跳转、Esc 清空。
   跳转 = 把该星系移到视野中心并选中（右侧信息栏随之更新）。 */
const searchInput = document.getElementById("galaxy-search");
const searchList = document.getElementById("galaxy-search-list");
let searchHits = [];
let searchCursor = -1;

function searchKey(text) {
  return String(text == null ? "" : text).trim().toLowerCase();
}

function findGalaxies(query) {
  const q = searchKey(query);
  if (!q) return [];
  return STARMAP_DATA.filter(function (sys) {
    return searchKey(sys.name).indexOf(q) >= 0 || searchKey(sys.nameEn).indexOf(q) >= 0;
  });
}

function renderSearchList() {
  if (!searchList) return;
  searchList.innerHTML = "";

  if (!searchInput.value.trim()) {          // 没输入内容就不弹列表
    searchList.hidden = true;
    return;
  }

  if (!searchHits.length) {
    const empty = document.createElement("div");
    empty.className = "map-search__empty";
    empty.textContent = "没有找到匹配的星系";
    searchList.appendChild(empty);
    searchList.hidden = false;
    return;
  }

  searchHits.forEach(function (sys, i) {
    const row = document.createElement("div");
    row.className = "map-search__item" + (i === searchCursor ? " is-active" : "");
    row.setAttribute("role", "option");
    row.dataset.index = String(i);

    const name = document.createElement("span");
    name.className = "map-search__name";
    name.textContent = sys.name || sys.id || "(未命名)";

    const en = document.createElement("span");
    en.className = "map-search__en";
    en.textContent = sys.nameEn || "";

    row.appendChild(name);
    row.appendChild(en);
    row.addEventListener("mousedown", function (e) {   // mousedown：抢在 blur 之前
      e.preventDefault();
      gotoGalaxy(sys);
    });
    searchList.appendChild(row);
  });

  searchList.hidden = false;
  const active = searchList.querySelector(".is-active");
  if (active && active.scrollIntoView) active.scrollIntoView({ block: "nearest" });
}

function updateSearch() {
  searchHits = findGalaxies(searchInput.value);
  searchCursor = searchHits.length ? 0 : -1;
  renderSearchList();
}

function closeSearchList() {
  if (!searchList) return;
  searchList.hidden = true;
  searchCursor = -1;
}

function moveSearchCursor(step) {
  if (!searchHits.length) return;
  searchCursor = (searchCursor + step + searchHits.length) % searchHits.length;
  renderSearchList();
}

/* 跳到某个星系：平滑移到视野中心 + 选中（地图高亮、右侧信息栏同步） */
function gotoGalaxy(sys) {
  const C = window.SSS_COORD;
  selectSystem(sys);
  if (C && sys) {
    if (overviewMode) {
      /* 全面浏览中选中星系：自动退出（缩回进入前的比例尺）并把这个星系居中 */
      exitOverviewForSystem(sys);
    } else {
      const cell = C.cell();
      /* 与「回到默认」共用同一套缓动（background 里的 panTo / RESET_MS） */
      C.panTo(C.w() / 2 - Number(sys.x) * cell, C.h() / 2 - Number(sys.y) * cell);
    }
  } else {
    drawStarMap();
  }
  closeSearchList();
  if (searchInput) searchInput.blur();
}

if (searchInput && searchList) {
  searchInput.addEventListener("input", updateSearch);
  searchInput.addEventListener("focus", function () {
    if (searchInput.value.trim()) updateSearch();
  });
  searchInput.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); moveSearchCursor(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); moveSearchCursor(-1); }
    else if (e.key === "Enter") {
      e.preventDefault();
      if (searchHits.length) gotoGalaxy(searchHits[Math.max(0, searchCursor)]);
    } else if (e.key === "Escape") {
      searchInput.value = "";
      searchHits = [];
      closeSearchList();
      searchInput.blur();
    }
  });
  /* 点到别处就收起列表 */
  document.addEventListener("pointerdown", function (e) {
    if (!e.target.closest || !e.target.closest(".map-search")) closeSearchList();
  });
}

// ── 滤镜面板（控制条最左边） ──
const filterBtn = document.getElementById("filter-btn");
const filterPanel = document.getElementById("filter-panel");
const filterSheet = document.getElementById("filter-panel-sheet");
const filterToggle = document.getElementById("filter-panel-toggle");
const filterList = filterPanel ? filterPanel.querySelector(".filter-panel__list") : null;
let filterItems = [];

/* 列表由顶部 FILTERS 注册表生成：以后加滤镜只改注册表 + 对应绘制分支 */
function renderFilterItems() {
  if (!filterList) return;
  filterList.innerHTML = "";
  filterItems = FILTERS.map((filter) => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "filter-panel__item";
    item.dataset.mode = filter.id;
    item.setAttribute("aria-pressed", "false");

    const name = document.createElement("span");
    name.className = "filter-panel__name";
    name.textContent = filter.name;

    const en = document.createElement("span");
    en.className = "filter-panel__en";
    en.textContent = filter.en;

    item.appendChild(name);
    item.appendChild(en);
    item.addEventListener("click", () => {
      /* 只切换滤镜，不收起面板：面板只能由左下按钮或边缘箭头关闭 */
      setDisplayMode(filter.id);
    });
    filterList.appendChild(item);
    return item;
  });
  document.body.dataset.filter = displayMode;   // 预留：新滤镜可挂 [data-filter] 样式
  syncFilterItems();
}

function syncFilterItems() {
  filterItems.forEach((item) => {
    const on = item.dataset.mode === displayMode;
    item.classList.toggle("is-active", on);
    item.setAttribute("aria-pressed", on ? "true" : "false");
  });
}

function setDisplayMode(mode) {
  const filter = FILTERS.find((f) => f.id === mode) || FILTERS[0];
  if (filter.id === displayMode) return;
  displayMode = filter.id;
  const factionOn = filter.palette === "faction";

  /* CSS 色板立即切换（依赖它的属性各自带 transition）；背景画布与星点另外缓动。
     以后新增的滤镜如果也要整页换色，按 filter.palette 在这里加分支。 */
  document.body.classList.toggle("filter-faction", factionOn);
  document.body.dataset.filter = filter.id;
  if (filterBtn) filterBtn.classList.toggle("is-on", filter.id !== "none");
  syncFilterItems();

  applySkyPalette(factionOn);   // 背景：淡出 → 换色 → 淡入
  tweenFaction(factionOn);      // 星点 / 领地：420ms 缓动
}

function openFilterPanel(open) {
  if (!filterPanel) return;
  filterPanel.classList.toggle("is-open", open);
  document.body.classList.toggle("filter-panel-open", open);
  if (filterSheet) filterSheet.setAttribute("aria-hidden", open ? "false" : "true");
  if (filterBtn) filterBtn.setAttribute("aria-expanded", open ? "true" : "false");
  if (filterToggle) {
    filterToggle.setAttribute("aria-expanded", open ? "true" : "false");
    filterToggle.setAttribute("aria-label", open ? "收起滤镜" : "展开滤镜");
  }
  if (open) {
    const active = filterItems.find((item) => item.getAttribute("aria-pressed") === "true") || filterItems[0];
    if (active) active.focus();
  }
}

if (filterBtn && filterPanel) {
  renderFilterItems();
  const toggleFilterPanel = () => openFilterPanel(!filterPanel.classList.contains("is-open"));
  filterBtn.addEventListener("click", toggleFilterPanel);
  if (filterToggle) filterToggle.addEventListener("click", toggleFilterPanel);
  /* 只有上面两个按钮能开合；点面板内、选滤镜、按 Esc 都不会收起 */
}

// ── 启动 ──
function init() {
  // 背景已在初始化时把视图复位到默认比例尺（既非最大也非最小）
  resizeCanvas();
  drawStarMap();
  syncZoomUI();
  renderSystemInfo(null, true);
  /* 注意：这里原先调用了 buildSystemList()，但全文件并无该函数定义，
     会让 init() 在每次加载时抛 ReferenceError（星图与右侧信息都停在初始态）。
     已移除该调用；若以后需要系统列表，请先补上函数定义。 */
  /* 调试接口：返回每个星系实际绘制到的画布像素位置 */
  window.SSS_STARMAP = {
    positions: function () {
      const size = getCanvasScale();
      return STARMAP_DATA.map(function (sys) {
        const p = systemPixel(sys, size.w, size.h);
        return { id: sys.id, px: p.px, py: p.py };
      });
    },
    territories: function () {
      if (!factionTerritories) factionTerritories = buildFactionTerritories();
      return factionTerritories;
    },
    mode: function () { return displayMode; }
  };
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}

/* 字体是异步加载的：首帧如果抢在 Sarasa 就位前画出，canvas 上的星名会落到
   回退字体，而且画布不会自己重画。字体就绪后补一帧，保证星名始终是更纱黑体。 */
if (document.fonts && document.fonts.load) {
  document.fonts.load('15px "Sarasa"').then(function () {
    if (canvas.width) drawStarMap();
  }, function () { /* 字体加载失败就维持当前这一帧 */ });
}