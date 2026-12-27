import type { Beat } from '../types';

export type BoundaryNode = {
  level: 'ZONE' | 'WARD';
  name: string;
  displayName?: string | null;
  boundary?: unknown;
};

function xml(value: string) {
  return value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function path(points: unknown, ring = false): string {
  if (!Array.isArray(points) || points.length < (ring ? 3 : 2)) return '';
  const coords: string[] = [];
  for (const point of points) {
    if (!Array.isArray(point)) return '';
    const [lng, lat] = point;
    if (!Number.isFinite(lng) || !Number.isFinite(lat) || Math.abs(lng) > 180 || Math.abs(lat) > 90) return '';
    coords.push(`${lng},${lat},0`);
  }
  if (ring && coords[0] !== coords[coords.length - 1]) coords.push(coords[0]);
  if (coords.length < (ring ? 4 : 2)) return '';
  const tag = ring ? 'LinearRing' : 'LineString';
  return `<${tag}><coordinates>${coords.join(' ')}</coordinates></${tag}>`;
}

function multi(parts: string[]): string {
  if (!parts.length || parts.some(part => !part)) return '';
  return parts.length === 1 ? parts[0] : '<MultiGeometry>' + parts.join('') + '</MultiGeometry>';
}

function polygon(rings: unknown): string {
  if (!Array.isArray(rings) || !rings.length) return '';
  const boundaries = rings.map(ring => path(ring, true));
  if (boundaries.some(ring => !ring)) return '';
  return '<Polygon>' + boundaries.map((ring,i) => {
    const tag = i ? 'innerBoundaryIs' : 'outerBoundaryIs';
    return `<${tag}>${ring}</${tag}>`;
  }).join('') + '</Polygon>';
}

function geometry(value: unknown): string {
  if (typeof value === 'string') {
    try { return geometry(JSON.parse(value)); } catch { return ''; }
  }
  if (!value || typeof value !== 'object') return '';
  const g = value as {type:string; coordinates?:unknown[]; geometry?:unknown; features?:unknown[]; geometries?:unknown[]};
  const c = Array.isArray(g.coordinates) ? g.coordinates : [];
  switch (g.type) {
    case 'Feature': return geometry(g.geometry);
    case 'FeatureCollection': return Array.isArray(g.features) ? multi(g.features.map(geometry)) : '';
    case 'GeometryCollection': return Array.isArray(g.geometries) ? multi(g.geometries.map(geometry)) : '';
    case 'Polygon': return polygon(c);
    case 'MultiPolygon': return multi(c.map(polygon));
    case 'LineString': return path(c);
    case 'MultiLineString': return multi(c.map(line => path(line)));
    default: return '';
  }
}

export function cityKml(city: {id:string; name:string}, nodes: BoundaryNode[], beats: Beat[]) {
  const folders = { Zones: [] as string[], Wards: [] as string[], 'Sweeping beats': [] as string[] };
  let skipped = 0, count = 0;
  function add(folder: keyof typeof folders, name: string, shape: string) {
    if (!shape) { skipped++; return; }
    count++;
    folders[folder].push(`<Placemark><name>${xml(name)}</name>${shape}</Placemark>`);
  }
  for (const n of nodes) {
    const name = n.displayName && n.displayName !== n.name ? n.name + ' - ' + n.displayName : n.name;
    add(n.level === 'ZONE' ? 'Zones' : 'Wards', name, geometry(n.boundary));
  }
  for (const b of beats) {
    if (b.cityId !== city.id) continue;
    const shape = geometry(b.geometry) || multi((b.segments || []).map(segment => geometry(segment.geometry)));
    add('Sweeping beats', b.name || b.beatNumber || b.id, shape);
  }
  const content = Object.entries(folders).map(([name, items]) =>
    `<Folder><name>${name}</name>${items.join('')}</Folder>`).join('');
  const kml = `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${xml(city.name)}</name>${content}</Document></kml>`;
  return { kml, count, skipped };
}

const earthStyles = `
  <Style id="beat-normal"><LineStyle><color>ff2dc0fb</color><width>1.33333</width></LineStyle><PolyStyle><color>40ffffff</color></PolyStyle></Style>
  <Style id="beat-highlight"><LineStyle><color>ff2dc0fb</color><width>2</width></LineStyle><PolyStyle><color>40ffffff</color></PolyStyle></Style>
  <StyleMap id="beat">
    <Pair><key>normal</key><styleUrl>#beat-normal</styleUrl></Pair>
    <Pair><key>highlight</key><styleUrl>#beat-highlight</styleUrl></Pair>
  </StyleMap>`;

// Use the extent of the exported route, including every disconnected sub-beat.
function lookAt(shape: string) {
  let west = 180, east = -180, north = -90, south = 90;
  for (const match of shape.matchAll(/<coordinates>([^<]+)<\/coordinates>/g)) {
    for (const point of match[1].split(' ')) {
      const [lng, lat] = point.split(',').map(Number);
      west = Math.min(west, lng);
      east = Math.max(east, lng);
      south = Math.min(south, lat);
      north = Math.max(north, lat);
    }
  }
  const latitude = (north + south) / 2;
  const span = Math.max(north - south, (east - west) * Math.cos(latitude * Math.PI / 180));
  const range = Math.max(120, Math.ceil(span * 111320 * 2));
  return `<LookAt><longitude>${(west + east) / 2}</longitude><latitude>${latitude}</latitude><altitude>0</altitude><heading>0</heading><tilt>0</tilt><range>${range}</range><altitudeMode>relativeToGround</altitudeMode></LookAt>`;
}

export function wardBeatKml(cityId: string, title: string, beats: Beat[], employees: Map<string,string>) {
  const marks: string[] = [];
  let skipped = 0;
  for (const b of beats) {
    if (b.cityId !== cityId) continue;
    const shape = geometry(b.geometry) || multi((b.segments || []).map(segment => geometry(segment.geometry)));
    if (!shape) { skipped++; continue; }
    const name = b.name?.trim() || b.beatNumber || b.id;
    const names = new Set([
      ...(b.segments || []).map(s => s.employeeAssignedToName || (s.employeeAssignedToId && employees.get(s.employeeAssignedToId))),
      ...(b.assignedEmployeeIds || []).map(id => employees.get(id))
    ].filter((n): n is string => !!n && !name.toLowerCase().includes(n.toLowerCase())));
    const label = names.size ? name + ' ' + [...names].join(', ') : name;
    marks.push(`  <Placemark id="beat-${marks.length+1}">
    <name>${xml(label)}</name>
    ${lookAt(shape)}
    <styleUrl>#beat</styleUrl>
    ${shape}
  </Placemark>`);
  }
  const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">
<Document>
  <name>${xml(title)}</name>
  <visibility>1</visibility>${earthStyles}
${marks.join('\n')}
</Document>
</kml>`;
  return { kml, count: marks.length, skipped };
}

export function downloadKml(kml: string, title: string) {
  const href = URL.createObjectURL(new Blob([kml], {type: 'application/vnd.google-earth.kml+xml;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = href;
  link.download = (title.replace(/[^\p{L}\p{M}\p{N} _-]+/gu, '-').replace(/-+/g, '-') || 'city-map') + '.kml';
  document.body.appendChild(link);
  try { link.click(); } finally { link.remove(); setTimeout(() => URL.revokeObjectURL(href), 30000); }
}
