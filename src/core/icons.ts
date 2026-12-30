type SvgShape =
  | ['path', string, string?]
  | ['circle', number, number, number, string?]
  | ['line', number, number, number, number, string?]
  | ['rect', number, number, number, number, number?, string?]
  | ['polyline', string, string?];

export type WeatherIconName =
  | 'sun'
  | 'moon'
  | 'cloud-sun'
  | 'cloud-moon'
  | 'cloud'
  | 'fog'
  | 'rain'
  | 'snow'
  | 'storm';

export type IconName =
  | 'calendar'
  | 'bookmark'
  | 'check-square'
  | 'sliders'
  | 'search'
  | 'plus'
  | 'x'
  | 'more'
  | 'chevron-right'
  | 'chevron-left'
  | 'chevron-down'
  | 'folder'
  | 'pin'
  | 'check'
  | 'trash'
  | 'copy'
  | 'refresh'
  | 'globe'
  | 'upload'
  | 'download'
  | 'arrow-up-right'
  | 'timer'
  | 'play'
  | 'pause'
  | 'volume'
  | 'volume-x'
  | 'eye'
  | 'eye-off'
  | 'focus'
  | 'minimize'
  | 'calculator'
  | 'layers'
  | WeatherIconName;

const SVG_NS = 'http://www.w3.org/2000/svg';

const ICON_SHAPES: Record<IconName, SvgShape[]> = {
  calendar: [
    ['rect', 3, 4, 18, 18, 2],
    ['line', 16, 2, 16, 6],
    ['line', 8, 2, 8, 6],
    ['line', 3, 10, 21, 10],
  ],
  bookmark: [['path', 'M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z']],
  'check-square': [
    ['rect', 3, 3, 18, 18, 3],
    ['polyline', '9 12 11 14 15 10'],
  ],
  sliders: [
    ['line', 4, 21, 4, 14],
    ['line', 4, 10, 4, 3],
    ['line', 12, 21, 12, 12],
    ['line', 12, 8, 12, 3],
    ['line', 20, 21, 20, 16],
    ['line', 20, 12, 20, 3],
    ['line', 2, 14, 6, 14],
    ['line', 10, 8, 14, 8],
    ['line', 18, 16, 22, 16],
  ],
  search: [
    ['circle', 11, 11, 7],
    ['line', 20, 20, 16.2, 16.2],
  ],
  plus: [
    ['line', 12, 5, 12, 19],
    ['line', 5, 12, 19, 12],
  ],
  x: [
    ['line', 18, 6, 6, 18],
    ['line', 6, 6, 18, 18],
  ],
  more: [
    ['circle', 12, 5, 1],
    ['circle', 12, 12, 1],
    ['circle', 12, 19, 1],
  ],
  'chevron-right': [['polyline', '9 18 15 12 9 6']],
  'chevron-left': [['polyline', '15 18 9 12 15 6']],
  'chevron-down': [['polyline', '6 9 12 15 18 9']],
  folder: [['path', 'M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z']],
  pin: [
    ['path', 'M12 17v5'],
    ['path', 'M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6a1 1 0 0 1 1-1h1V3H7v2h1a1 1 0 0 1 1 1z'],
  ],
  check: [['polyline', '20 6 9 17 4 12']],
  trash: [
    ['polyline', '3 6 5 6 21 6'],
    ['path', 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6'],
    ['path', 'M10 11v6'],
    ['path', 'M14 11v6'],
    ['path', 'M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2'],
  ],
  copy: [
    ['rect', 9, 9, 13, 13, 2],
    ['path', 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'],
  ],
  refresh: [
    ['path', 'M21 12a9 9 0 1 1-2.64-6.36'],
    ['polyline', '21 3 21 9 15 9'],
  ],
  globe: [
    ['circle', 12, 12, 9],
    ['line', 3, 12, 21, 12],
    ['path', 'M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18'],
  ],
  upload: [
    ['path', 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4'],
    ['polyline', '17 8 12 3 7 8'],
    ['line', 12, 3, 12, 15],
  ],
  download: [
    ['path', 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4'],
    ['polyline', '7 10 12 15 17 10'],
    ['line', 12, 15, 12, 3],
  ],
  'arrow-up-right': [
    ['line', 7, 17, 17, 7],
    ['polyline', '7 7 17 7 17 17'],
  ],
  timer: [
    ['line', 10, 2, 14, 2],
    ['line', 12, 14, 15, 11],
    ['circle', 12, 14, 8],
  ],
  play: [['path', 'M6 4l14 8-14 8V4z']],
  pause: [
    ['rect', 6, 4, 4, 16, 1],
    ['rect', 14, 4, 4, 16, 1],
  ],
  volume: [
    ['path', 'M11 5L6 9H2v6h4l5 4V5z'],
    ['path', 'M15.54 8.46a5 5 0 0 1 0 7.07'],
  ],
  'volume-x': [
    ['path', 'M11 5L6 9H2v6h4l5 4V5z'],
    ['line', 22, 9, 16, 15],
    ['line', 16, 9, 22, 15],
  ],
  eye: [
    ['path', 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z'],
    ['circle', 12, 12, 3],
  ],
  'eye-off': [
    ['path', 'M17.94 17.94A10.07 10.07 0 0 1 12 19c-6.5 0-10-7-10-7a18.45 18.45 0 0 1 5.06-5.94'],
    ['path', 'M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19'],
    ['line', 1, 1, 23, 23],
  ],
  focus: [
    ['path', 'M3 7V5a2 2 0 0 1 2-2h2'],
    ['path', 'M17 3h2a2 2 0 0 1 2 2v2'],
    ['path', 'M21 17v2a2 2 0 0 1-2 2h-2'],
    ['path', 'M7 21H5a2 2 0 0 1-2-2v-2'],
    ['circle', 12, 12, 2.5],
  ],
  minimize: [
    ['path', 'M8 3v3a2 2 0 0 1-2 2H3'],
    ['path', 'M21 8h-3a2 2 0 0 1-2-2V3'],
    ['path', 'M3 16h3a2 2 0 0 1 2 2v3'],
    ['path', 'M16 21v-3a2 2 0 0 1 2-2h3'],
  ],
  calculator: [
    ['rect', 4, 2, 16, 20, 2],
    ['line', 8, 6, 16, 6],
    ['line', 8, 11, 8.01, 11],
    ['line', 12, 11, 12.01, 11],
    ['line', 16, 11, 16.01, 11],
    ['line', 8, 15, 8.01, 15],
    ['line', 12, 15, 12.01, 15],
    ['line', 16, 15, 16.01, 15],
    ['line', 8, 19, 8.01, 19],
    ['line', 12, 19, 16, 19],
  ],
  layers: [
    ['path', 'M12 2L2 7l10 5 10-5-10-5z'],
    ['path', 'M2 12l10 5 10-5'],
    ['path', 'M2 17l10 5 10-5'],
  ],
  sun: [
    ['circle', 12, 12, 4, 'w-sun-core'],
    ['line', 12, 2, 12, 4, 'w-sun-ray'],
    ['line', 12, 20, 12, 22, 'w-sun-ray'],
    ['line', 4.93, 4.93, 6.34, 6.34, 'w-sun-ray'],
    ['line', 17.66, 17.66, 19.07, 19.07, 'w-sun-ray'],
    ['line', 2, 12, 4, 12, 'w-sun-ray'],
    ['line', 20, 12, 22, 12, 'w-sun-ray'],
    ['line', 4.93, 19.07, 6.34, 17.66, 'w-sun-ray'],
    ['line', 17.66, 6.34, 19.07, 4.93, 'w-sun-ray'],
  ],
  moon: [['path', 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z', 'w-moon-body']],
  'cloud-sun': [
    ['path', 'M12 2v2', 'w-sun-pulse'],
    ['path', 'M4.93 4.93l1.41 1.41', 'w-sun-pulse'],
    ['path', 'M20 12h2', 'w-sun-pulse'],
    ['path', 'M19.07 4.93l-1.41 1.41', 'w-sun-pulse'],
    ['path', 'M15.947 12.65a4 4 0 0 0-5.925-4.128', 'w-sun-pulse'],
    ['path', 'M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6z', 'w-cloud-body'],
  ],
  'cloud-moon': [
    ['path', 'M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6z', 'w-cloud-body'],
    ['path', 'M18 11a4 4 0 0 0-4.9-5.2A5 5 0 0 1 18 11z', 'w-moon-body'],
  ],
  cloud: [['path', 'M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9z', 'w-cloud-body']],
  fog: [
    ['path', 'M4 14h16', 'w-fog-1'],
    ['path', 'M6 18h12', 'w-fog-2'],
    ['path', 'M17.5 10H9a4.5 4.5 0 0 1 4.2-6 4 4 0 0 1 4.3 6z', 'w-cloud-body'],
  ],
  rain: [
    ['path', 'M16 13V17', 'w-drop w-drop-3'],
    ['path', 'M8 13V17', 'w-drop w-drop-1'],
    ['path', 'M12 15V19', 'w-drop w-drop-2'],
    ['path', 'M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25', 'w-cloud-body'],
  ],
  snow: [
    ['path', 'M20 17.58A5 5 0 0 0 18 8h-1.26A8 8 0 1 0 4 16.25', 'w-cloud-body'],
    ['line', 8, 16, 8.01, 16, 'w-flake w-flake-1'],
    ['line', 8, 20, 8.01, 20, 'w-flake w-flake-2'],
    ['line', 12, 18, 12.01, 18, 'w-flake w-flake-3'],
    ['line', 12, 22, 12.01, 22, 'w-flake w-flake-1'],
    ['line', 16, 16, 16.01, 16, 'w-flake w-flake-2'],
    ['line', 16, 20, 16.01, 20, 'w-flake w-flake-3'],
  ],
  storm: [
    ['path', 'M19 16.9A5 5 0 0 0 18 7h-1.26a8 8 0 1 0-11.62 9', 'w-cloud-body'],
    ['polyline', '13 11 9 17 15 17 11 23', 'w-bolt'],
  ],
};

const WEATHER_ICONS = new Set<IconName>([
  'sun',
  'moon',
  'cloud-sun',
  'cloud-moon',
  'cloud',
  'fog',
  'rain',
  'snow',
  'storm',
]);

export function icon(name: IconName, size = 18): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.75');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  if (WEATHER_ICONS.has(name)) {
    svg.setAttribute('class', `tn-w-icon tn-w-${name}`);
  }

  // Group sun rays so they rotate smoothly as one compositor layer
  let sunRaysGroup: SVGGElement | null = null;
  if (name === 'sun') {
    sunRaysGroup = document.createElementNS(SVG_NS, 'g');
    sunRaysGroup.setAttribute('class', 'w-sun-rays');
  }

  for (const shape of ICON_SHAPES[name]) {
    const type = shape[0];
    const node = document.createElementNS(SVG_NS, type);
    let cls: string | undefined;

    if (type === 'path') {
      node.setAttribute('d', shape[1]);
      cls = shape[2];
    } else if (type === 'circle') {
      node.setAttribute('cx', String(shape[1]));
      node.setAttribute('cy', String(shape[2]));
      node.setAttribute('r', String(shape[3]));
      cls = shape[4];
    } else if (type === 'line') {
      node.setAttribute('x1', String(shape[1]));
      node.setAttribute('y1', String(shape[2]));
      node.setAttribute('x2', String(shape[3]));
      node.setAttribute('y2', String(shape[4]));
      cls = shape[5];
    } else if (type === 'rect') {
      node.setAttribute('x', String(shape[1]));
      node.setAttribute('y', String(shape[2]));
      node.setAttribute('width', String(shape[3]));
      node.setAttribute('height', String(shape[4]));
      if (shape[5] !== undefined) node.setAttribute('rx', String(shape[5]));
      cls = shape[6];
    } else if (type === 'polyline') {
      node.setAttribute('points', shape[1]);
      cls = shape[2];
    }

    if (cls) node.setAttribute('class', cls);

    if (sunRaysGroup && cls === 'w-sun-ray') {
      sunRaysGroup.appendChild(node);
    } else {
      svg.appendChild(node);
    }
  }

  if (sunRaysGroup) {
    svg.appendChild(sunRaysGroup);
  }

  return svg;
}
