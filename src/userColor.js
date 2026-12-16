// ألوان أسماء بنمط شات كيك: لون ثابت لكل اسم
const PALETTE = ['#ff6b6b', '#ff9f43', '#feca57', '#53e69d', '#1dd1a1', '#48dbfb', '#54a0ff', '#a29bfe', '#d980fa', '#ff7eb6', '#c4e538', '#00d2d3', '#fd79a8', '#74b9ff', '#fab1a0'];
export const userColor = name => {
  let h = 0; for (const ch of String(name || '?')) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
};
export const initialOf = name => [...String(name || '?').replace(/^@/, '')][0]?.toUpperCase() || '?';
