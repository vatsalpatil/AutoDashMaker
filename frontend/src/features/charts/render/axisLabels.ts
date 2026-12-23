/** Category axis fit (pure): never skip a name, tilt when names would collide, and drop bar values that would overlap. */
export function axisFit(names: unknown[], seriesCount: number, width: number) {
  const dates = names.every((n) => /^\d{4}-\d{2}/.test(String(n)));   // a time axis may skip ticks; categories may not
  const showAll = !dates && names.length <= 25;
  const longest = Math.max(0, ...names.map((n) => String(n).length));
  const tilt = showAll && width > 0 && names.length * (longest * 6.5 + 8) > width - 100;
  const roomForValues = width === 0 || (width - 100) / Math.max(1, names.length * seriesCount) >= 30;
  const height = Math.round(Math.min(120, longest * 3.4 + 26));   // room a 30 degree label needs, so it never runs into the legend
  return { interval: showAll ? 0 : ('preserveEnd' as const), angle: tilt ? -30 : 0, height, roomForValues };
}
