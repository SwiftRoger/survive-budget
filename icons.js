/**
 * Reusable crisp SVG icons (zero external dependencies, 100% offline).
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvg(viewBox, paths, className = 'icon') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add(className);

  for (const def of paths) {
    const el = document.createElementNS(SVG_NS, def.tag || 'path');
    for (const [k, v] of Object.entries(def)) {
      if (k !== 'tag') el.setAttribute(k, v);
    }
    svg.appendChild(el);
  }
  return svg;
}

export function iconForBill(name = '') {
  const lower = name.toLowerCase();
  if (/rent|home|house|room/.test(lower)) {
    return createSvg('0 0 24 24', [
      { d: 'M3 10.5 12 3l9 7.5' },
      { d: 'M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5' },
      { d: 'M9 21v-6h6v6' },
    ]);
  }
  if (/wi-?fi|net|internet|data|phone/.test(lower)) {
    return createSvg('0 0 24 24', [
      { d: 'M5 12.55a11 11 0 0 1 14.08 0' },
      { d: 'M1.42 9a16 16 0 0 1 21.16 0' },
      { d: 'M8.53 16.11a6 6 0 0 1 6.95 0' },
      { tag: 'circle', cx: '12', cy: '19.5', r: '1', fill: 'currentColor' },
    ]);
  }
  if (/util|elec|power|water|light/.test(lower)) {
    return createSvg('0 0 24 24', [
      { d: 'M13 2 4 14h7l-1 8 10-12h-7l0-8z' },
    ]);
  }
  if (/gas|fuel/.test(lower)) {
    return createSvg('0 0 24 24', [
      { d: 'M4 20V6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v14' },
      { d: 'M2 20h15' },
      { d: 'M7 8h5v4H7z' },
      { d: 'M15 11h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V9l-2-2' },
    ]);
  }
  return createSvg('0 0 24 24', [
    { tag: 'circle', cx: '6', cy: '12', r: '1.3', fill: 'currentColor', stroke: 'none' },
    { tag: 'circle', cx: '12', cy: '12', r: '1.3', fill: 'currentColor', stroke: 'none' },
    { tag: 'circle', cx: '18', cy: '12', r: '1.3', fill: 'currentColor', stroke: 'none' },
  ]);
}

export function iconCheck() {
  return createSvg('0 0 24 24', [{ d: 'M5 12.5 9.5 17 19 7' }]);
}

export function iconTrash() {
  return createSvg('0 0 24 24', [
    { d: 'M3 6h18' },
    { d: 'M8 6V4h8v2' },
    { d: 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6' },
  ]);
}

export function iconPencil() {
  return createSvg('0 0 24 24', [
    { d: 'M12 20h9' },
    { d: 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z' },
  ]);
}
