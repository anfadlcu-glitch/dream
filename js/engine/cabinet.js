export const CABINET_DOORS = Object.freeze([7, 8]);
export const CABINET_HOLD_MS = 420;
export const cabinetMode = (value) => ({ bright: 'bright', dark: 'dark', 밝음: 'bright', 어둠: 'dark' })[value] === 'bright' ? 'bright' : 'dark';
export const cabinetClues = (cabinet) => Object.fromEntries(CABINET_DOORS.flatMap(n => {
  const text = typeof cabinet?.clues?.[n] === 'string' ? cabinet.clues[n].trim().slice(0, 300) : '';
  return text ? [[n, text]] : [];
}));
export function cabinetCell(x, y) {
  const col = Math.floor((x - 39) / 106), row = Math.floor((y - 49) / 109);
  return col >= 0 && col < 3 && row >= 0 && row < 3 ? 1 + col + row * 3 : 0;
}
export const cabinetSlot = (n) => [39 + ((n - 1) % 3) * 106, 49 + Math.floor((n - 1) / 3) * 109];
