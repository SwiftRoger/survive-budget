/**
 * Signature Living Landscape Component
 * Renders an animated layered mountain SVG scene that shifts mood
 * according to financial health and time of day:
 * - on-track: Sunrise & clear emerald skies
 * - approaching: Golden sunset
 * - low-balance: Cloudy muted mountains
 * - overspending: Dark stormy landscape with rain
 * - night: Moonlight & subtle moving stars
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

export function resolveLandscapeMood(snap, overrideMood = 'auto', now = new Date()) {
  if (overrideMood && overrideMood !== 'auto') return overrideMood;

  if (snap.shortfall > 0 || snap.remainingToday < 0) {
    return 'overspending';
  }
  const lowThreshold = Math.max(2, snap.daysLeft * 1.25);
  if (snap.todayTarget <= 0 || snap.unreservedCashNow <= lowThreshold) {
    return 'low-balance';
  }
  const effectiveRemaining = snap.remainingToday + (snap.sweptToday || 0);
  if (snap.todayTarget > 0 && effectiveRemaining <= snap.todayTarget * 0.3) {
    return 'approaching';
  }
  const hour = now.getHours();
  if (hour < 6 || hour >= 20) {
    return 'night';
  }
  return 'on-track';
}

function el(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

export function createLandscapeSvg(idPrefix = 'hero') {
  const svg = el('svg', {
    viewBox: '0 0 400 180',
    preserveAspectRatio: 'xMidYMid slice',
    class: 'landscape-svg',
    'aria-hidden': 'true',
  });

  const defs = el('defs');

  // Sky gradient (uses CSS variables on .landscape-host!)
  const skyGrad = el('linearGradient', { id: `${idPrefix}-sky`, x1: '0%', y1: '0%', x2: '20%', y2: '100%' });
  skyGrad.append(
    el('stop', { offset: '0%', class: 'sky-stop-1' }),
    el('stop', { offset: '55%', class: 'sky-stop-2' }),
    el('stop', { offset: '100%', class: 'sky-stop-3' }),
  );

  const sunGlow = el('radialGradient', { id: `${idPrefix}-sunglow`, cx: '50%', cy: '50%', r: '50%' });
  sunGlow.append(
    el('stop', { offset: '0%', class: 'sun-glow-core' }),
    el('stop', { offset: '45%', class: 'sun-glow-mid' }),
    el('stop', { offset: '100%', class: 'sun-glow-edge' }),
  );

  defs.append(skyGrad, sunGlow);
  svg.appendChild(defs);

  // 1. Sky backdrop
  svg.appendChild(el('rect', { x: 0, y: 0, width: 400, height: 180, fill: `url(#${idPrefix}-sky)` }));

  // 2. Stars layer (visible in night mood)
  const starsGroup = el('g', { class: 'landscape-stars' });
  const starCoords = [
    [42, 24, 1.3, 's1'], [96, 18, 1.0, 's2'], [148, 36, 1.5, 's3'],
    [210, 16, 1.1, 's1'], [258, 32, 1.4, 's2'], [344, 22, 1.2, 's3'],
    [68, 52, 0.9, 's2'], [184, 54, 1.2, 's1'], [298, 48, 1.0, 's3'],
    [372, 42, 1.3, 's1'],
  ];
  for (const [cx, cy, r, cls] of starCoords) {
    starsGroup.appendChild(el('circle', { cx, cy, r, class: `star ${cls}` }));
  }
  svg.appendChild(starsGroup);

  // 3. Sun / Moon + Subtle rays
  const celestial = el('g', { class: 'landscape-celestial' });
  celestial.appendChild(el('circle', { cx: 310, cy: 84, r: 68, fill: `url(#${idPrefix}-sunglow)`, class: 'sun-halo' }));
  celestial.appendChild(el('circle', { cx: 310, cy: 84, r: 17, class: 'sun-orb' }));
  svg.appendChild(celestial);

  // 4. Far misty mountain ridge
  svg.appendChild(el('path', {
    class: 'mountain-far',
    d: 'M-10,180 L-10,115 L45,86 L102,110 L168,72 L236,102 L292,78 L355,98 L410,82 L410,180 Z',
  }));

  // 5. Drifting clouds layer A
  const cloudsA = el('g', { class: 'landscape-clouds clouds-a' });
  cloudsA.appendChild(el('path', {
    class: 'cloud-shape',
    d: 'M20,66 Q38,52 64,58 Q88,48 112,62 Q132,62 138,72 Q80,78 20,66 Z',
  }));
  cloudsA.appendChild(el('path', {
    class: 'cloud-shape',
    d: 'M210,48 Q232,36 258,42 Q284,32 308,46 Q326,48 332,56 Q270,62 210,48 Z',
  }));
  svg.appendChild(cloudsA);

  // 6. Mid mountain ridge
  svg.appendChild(el('path', {
    class: 'mountain-mid',
    d: 'M-10,180 L-10,130 L58,104 L125,134 L196,94 L268,128 L334,102 L410,124 L410,180 Z',
  }));

  // 7. Drifting mist / low clouds layer B
  const cloudsB = el('g', { class: 'landscape-clouds clouds-b' });
  cloudsB.appendChild(el('path', {
    class: 'mist-shape',
    d: 'M-20,132 Q45,116 115,126 Q185,114 250,128 Q325,118 420,132 L420,152 L-20,152 Z',
  }));
  svg.appendChild(cloudsB);

  // 8. Storm rain layer (visible in overspending mood)
  const stormGroup = el('g', { class: 'landscape-storm' });
  for (let i = 0; i < 14; i++) {
    const x = 18 + i * 28;
    const y = (i % 3) * 18 + 10;
    stormGroup.appendChild(el('line', {
      x1: x,
      y1: y,
      x2: x - 12,
      y2: y + 36,
      class: `rain-drop r${i % 3}`,
    }));
  }
  svg.appendChild(stormGroup);

  // 9. Foreground dark ridge + pine tree silhouettes
  svg.appendChild(el('path', {
    class: 'mountain-near',
    d: 'M-10,180 L-10,150 L72,138 L154,154 L238,140 L328,124 L410,138 L410,180 Z',
  }));

  // Pine silhouettes along the right-foreground ridge
  const pines = el('path', {
    class: 'pine-trees',
    d: [
      'M260,180 L268,136 L276,180 Z',
      'M278,180 L287,128 L296,180 Z',
      'M298,180 L306,134 L314,180 Z',
      'M320,180 L330,118 L340,180 Z',
      'M342,180 L351,126 L360,180 Z',
      'M362,180 L371,120 L380,180 Z',
      'M380,180 L389,130 L398,180 Z',
      'M22,180 L29,144 L36,180 Z',
      'M40,180 L47,140 L54,180 Z',
    ].join(' '),
  });
  svg.appendChild(pines);

  return svg;
}
