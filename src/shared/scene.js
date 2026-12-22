// ---------------------------------------------------------------------------
// The illustrated header's picture: a room around its window
// ---------------------------------------------------------------------------

const sceneR = (x, y, w, h, fill, r = 0, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${r ? ` rx="${r}"` : ""} ${extra}/>`;
const sceneP = (d, fill, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
const sceneL = (d, stroke, w = 1, extra = "") =>
  `<path d="${d}" stroke="${stroke}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const sceneO = (x, y, r, fill, extra = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const sceneSeq = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const scenePlant = (x, y, s, night) =>
  `<g transform="translate(${x} ${y}) scale(${s})">${sceneP("M0 -10Q-9 -16 -10 -27Q-1 -22 0 -10M0 -10Q9 -15 11 -25Q2 -21 0 -10M0 -10Q-3 -22 1 -33Q5 -22 0 -10M0 -10Q-10 -10 -14 -17Q-5 -18 0 -10M0 -10Q9 -9 14 -15Q6 -17 0 -10", night ? "#2f7a4e" : "#4aa564")}` +
  `${sceneP("M-7 -11H7L5 0H-5Z", night ? "#8a4a2c" : "#d0744a")}${sceneR(-8, -13, 16, 3.2, night ? "#9b5635" : "#e08a5e", 1)}</g>`;
const sceneCloud = (x, y, s, fill, line) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><g fill="${fill}"><circle cx="-17" cy="0" r="7.5"/><circle cx="-8" cy="-7" r="9.5"/><circle cx="5" cy="-10" r="12"/><circle cx="17" cy="-3" r="9"/><circle cx="25" cy="2" r="5.6"/><rect x="-25" y="-2" width="56" height="9.6" rx="4.8"/></g>` +
  `${sceneL("M-7 3a7 7 0 0 1 9 -5M9 4a8 8 0 0 1 9 -6", line, 1.5, 'opacity=".75"')}</g>`;

// 230 × 80, drawn to the banner's right edge (x 200 to 430). Closed, the window's curtains are nearly drawn; open, its two
// leaves swing into the room, the curtains blow and a breeze comes in. Outside: the garden, sun by day, moon by night, rain
// clouds when it rains, a veil when the air is poor. `mark`: a red cross on the window (keep it closed) or an amber sign
// (a short airing). `loop`: one loop of the animations (s), 0 without them.
export const airingRoom = ({ night, open, wide, rain, haze, mark, loop }) => {
  const k = (day, dark) => (night ? dark : day);
  const frame = k("#fff", "#9aa4b5");
  const glass = k("#cfeafb", "#4d6a92");
  const curtain = k("#9fcf7a", "#4f7a45");
  const fall = (i) => (loop ? `<animateTransform attributeName="transform" type="translate" values="4 -14;-2 8" dur="${loop / 3}s" begin="${(i * 0.09).toFixed(2)}s" repeatCount="indefinite"/>` : "");
  const drops = rain ? sceneSeq(16, (i) => `<g>${sceneL(`M${314 + ((i * 17) % 62)} ${24 + ((i * 11) % 28)}l-2 6`, k("#4d7ba8", "#8fb8e6"), 1.2)}${fall(i)}</g>`) : "";
  const wet = rain || haze;
  // The garden, cut by the window: a nested picture clips it without an id, so that cards on a page never share one.
  const garden = `<svg x="312" y="12" width="66" height="48" viewBox="312 12 66 48">
    ${sceneR(312, 12, 66, 48, wet ? k("#9fb1c2", "#1b2636") : k("#86c8f4", "#14233f"))}${sceneR(312, 32, 66, 28, wet ? k("#c3cfda", "#2c3b4e") : k("#d3eefc", "#2a4269"), 0, 'opacity=".6"')}
    ${rain ? "" : night ? sceneO(362, 22, 9, "#dfe8ff", 'opacity=".18"') + sceneO(362, 22, 4.5, "#f1ecd2") + sceneO(360, 21, 1.1, "#d6cfae") + sceneO(363.6, 23.4, 1.3, "#d6cfae") : sceneO(362, 22, 9, "#ffd257", 'opacity=".35"') + sceneO(362, 22, 5, "#ffb91f")}
    ${rain ? sceneCloud(330, 22, 0.85, k("#8494a6", "#46566d"), k("#5f7084", "#2c394e")) + sceneCloud(364, 20, 0.75, k("#93a2b3", "#4d5e76"), k("#66778b", "#2f3d54")) : sceneCloud(332, 26, 0.6, k("#fff", "#566b8e"), k("#b7cfe6", "#33456a"))}
    ${sceneP("M312 52q18 -9 36 -3t34 -3V60H312Z", k("#8ccb6d", "#24563f"))}
    ${sceneR(337, 47, 2, 10, k("#8a5a34", "#4a3524"))}${sceneO(338, 44, 6, k("#6fae28", "#2c5a3b"))}${sceneO(334.5, 47, 4, k("#7fbf33", "#336845"))}${sceneO(341.5, 47, 4, k("#7fbf33", "#336845"))}
    ${sceneR(357, 49, 14, 9, k("#4a8fc9", "#2f5a86"))}${sceneP("M355 50l9 -7l9 7Z", k("#e2502a", "#9c3a1c"))}${sceneR(359, 51.5, 3, 3, "#ffd98a")}${sceneR(365.5, 52, 3.5, 6, k("#fff", "#c9d3df"))}
    ${drops}${haze ? sceneR(312, 12, 66, 48, k("#cdb98a", "#8f8a6a"), 0, 'opacity=".6"') + sceneL("M322 24q6 -4 12 0t12 0M352 34q6 -4 12 0t12 0M330 46q6 -4 12 0t12 0", "#fff", 1.8, 'opacity=".55"') : ""}
  </svg>`;
  const leaf = (points) => `<path d="${points}" fill="${glass}" fill-opacity=".7" stroke="${frame}" stroke-width="3" stroke-linejoin="round"/>`;
  const sway = (x, a) => (loop && open ? `<animateTransform attributeName="transform" type="rotate" values="0 ${x} 5;${a} ${x} 5;0 ${x} 5" dur="${loop}s" repeatCount="indefinite"/>` : "");
  const breeze = ["M366 34Q340 26 316 38T262 38q-7 -1 -6 -6t7 -3", "M356 46Q330 40 306 50T246 50", "M340 24Q320 20 300 26T274 24"]
    .map((line, i) => {
      const flow = loop ? `<animate attributeName="stroke-dashoffset" values="92;0" dur="${loop}s" begin="${i * 0.4}s" repeatCount="indefinite"/>` : "";
      return `<path d="${line}" fill="none" stroke="${k("#fff", "#a9d5ff")}" stroke-width="2.2" stroke-linecap="round" opacity=".95"${loop ? ' stroke-dasharray="70 22"' : ""}>${flow}</path>`;
    })
    .join("");
  const d = wide ? 2 : 0;
  const drapes = open
    ? `<g>${sceneP(`M${286 - d} 4h13q-1 34 -8 62q-6 2 -9 1q5 -30 4 -63Z`, curtain)}${sceneL(`M${291 - d} 5q0 32 -5 61M${295 - d} 5q-1 30 -6 60`, "#000", 0.7, 'opacity=".15"')}${sway(292, 2.5)}</g>` +
      `<g>${sceneP(`M${404 + d} 4h-13q2 36 9 62q6 2 9 1q-6 -30 -5 -63Z`, curtain)}${sceneL(`M${399 + d} 5q1 32 6 61M${395 + d} 5q2 30 7 60`, "#000", 0.7, 'opacity=".15"')}${sway(398, -2.5)}</g>`
    : `${sceneP("M280 5h48q4 34 0 66h-44q-2 -32 -4 -66Z", curtain)}${sceneP("M410 5h-48q-4 34 0 66h44q2 -32 4 -66Z", curtain)}${sceneL("M288 6v64M297 6v64M306 6v64M315 6v64M323 6v64M402 6v64M393 6v64M384 6v64M375 6v64M367 6v64", "#000", 0.8, 'opacity=".14"')}`;
  const sign =
    mark === "no"
      ? sceneO(345, 36, 8.5, "#e5383b", 'stroke="#fff" stroke-width="1.5"') + sceneL("M341.8 32.8l6.4 6.4M348.2 32.8l-6.4 6.4", "#fff", 2.3)
      : mark === "short"
        ? sceneO(306, 18, 7.5, "#f08c1a", 'stroke="#fff" stroke-width="1.5"') + sceneL("M306 14.2v4M306 21.6v.1", "#fff", 2.2)
        : "";
  return `${sceneR(308, 8, 74, 56, frame, 2)}${garden}
    ${open ? leaf("M312 12L294 6V70L312 60Z") + leaf("M378 12L394 7V68L378 60Z") + sceneL("M303 9V65M296 37L311 35", frame, 1.5) : sceneL("M345 12V60M312 36H378", frame, 2)}
    ${sceneR(304, 62, 82, 3, k("#d5dce4", "#6d7788"), 1)}
    <g fill="${k("#fff", "#a5afbd")}" stroke="${k("#cbd3db", "#77818f")}" stroke-width=".7">${sceneSeq(8, (i) => `<rect x="${322 + i * 6}" y="67" width="5" height="12" rx="1.8"/>`)}</g>
    ${sceneR(open ? 282 : 276, 3, open ? 126 : 138, 2.2, k("#9a7650", "#6b5a48"), 1)}${drapes}
    ${scenePlant(open ? 420 : 254, 80, 1, night)}${open ? breeze : ""}${sign}`;
};

// The picture fades in right of the header's text, whatever its length and the card's width: --sf0 and --sf1 are where
// the fade starts and ends in the picture. `limit`: the share of the picture the text may cover at most.
export const fitScene = (root, text, limit) => {
  const banner = root?.querySelector?.(".banner");
  const box = banner?.querySelector?.(".room")?.getBoundingClientRect?.();
  if (!box?.width || !banner.style?.setProperty) return;
  let end = 0;
  for (const n of banner.querySelectorAll(text)) {
    const range = document.createRange();
    range.selectNodeContents(n);
    end = Math.max(end, Math.min(n.getBoundingClientRect().right, range.getBoundingClientRect().right));
  }
  const from = Math.round(Math.min(Math.max(end - box.left - 4, 0), box.width * limit));
  banner.style.setProperty("--sf0", `${from}px`);
  banner.style.setProperty("--sf1", `${from + Math.round(box.width * 0.15)}px`);
};
