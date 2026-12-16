/** ثيمات داكنة فقط. اللون الأخضر هو لون M92 الأساسي، والبقية بدائل */
export const THEMES = [
  { id: 'night', name: 'M92 الأخضر', swatch: ['#080b0b', '#28e0b0'], bar: '#080b0b' },
  { id: 'ocean', name: 'أزرق ليلي', swatch: ['#070d16', '#4cc9f0'], bar: '#070d16' },
  { id: 'royal', name: 'بنفسجي ملكي', swatch: ['#0b0912', '#a78bfa'], bar: '#0b0912' },
  { id: 'ember', name: 'كهرماني', swatch: ['#0e0a07', '#ffb347'], bar: '#0e0a07' },
  { id: 'rose', name: 'وردي', swatch: ['#12080d', '#ff7eb6'], bar: '#12080d' },
  { id: 'crimson', name: 'أحمر ناري', swatch: ['#100708', '#ff5a5f'], bar: '#100708' },
  { id: 'lime', name: 'ليموني', swatch: ['#0a0d06', '#b6f23a'], bar: '#0a0d06' },
  { id: 'gold', name: 'ذهبي', swatch: ['#0d0b05', '#f5d04c'], bar: '#0d0b05' },
  { id: 'indigo', name: 'نيلي', swatch: ['#080a14', '#7c8cff'], bar: '#080a14' },
  { id: 'teal', name: 'فيروزي هادئ', swatch: ['#06100f', '#3dd6d0'], bar: '#06100f' }
];
export const normalizeTheme = value => (THEMES.some(t => t.id === value) ? value : 'night');
export const themeBar = id => THEMES.find(t => t.id === id)?.bar || '#080b0b';
