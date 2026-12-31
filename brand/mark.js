// OUTBREAK mark: a launch ring with the spread leaving it. Glossy ceramic variants for the pfp.
export function markSvg(p, size = 1024) {
  const id = 'm' + Math.random().toString(36).slice(2, 7);
  const cx = 168, cy = 236, R = 94;
  const pt = (a, r) => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)];
  const [rx, ry] = pt(-42, R);
  const n1 = [262, 142], n2 = [326, 92], n3 = [318, 178], n4 = [236, 76];
  const sph = (c, r, fill, hi) => `<circle cx="${c[0]}" cy="${c[1]}" r="${r}" fill="url(#${id}${fill})" filter="url(#${id}sh)"/><ellipse cx="${c[0] - r * 0.28}" cy="${c[1] - r * 0.4}" rx="${r * 0.42}" ry="${r * 0.24}" fill="#fff" opacity="${hi}" transform="rotate(-25 ${c[0] - r * 0.28} ${c[1] - r * 0.4})"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="${size}" height="${size}">
<defs>
<radialGradient id="${id}bg" cx="30%" cy="22%" r="95%"><stop offset="0" stop-color="${p.bg0}"/><stop offset="1" stop-color="${p.bg1}"/></radialGradient>
<linearGradient id="${id}ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.ring0}"/><stop offset=".55" stop-color="${p.ring1}"/><stop offset="1" stop-color="${p.ring2}"/></linearGradient>
<radialGradient id="${id}n" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="${p.n0}"/><stop offset="1" stop-color="${p.n1}"/></radialGradient>
<radialGradient id="${id}g" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="${p.g0}"/><stop offset="1" stop-color="${p.g1}"/></radialGradient>
<filter id="${id}sh" filterUnits="userSpaceOnUse" x="-60" y="-60" width="520" height="520"><feDropShadow dx="0" dy="${p.sy}" stdDeviation="${p.sb}" flood-color="${p.shadow}" flood-opacity="${p.so}"/></filter>
${p.glow ? `<filter id="${id}glow" filterUnits="userSpaceOnUse" x="-60" y="-60" width="520" height="520"><feGaussianBlur stdDeviation="9"/></filter>` : ''}
${p.grid ? `<pattern id="${id}grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="10" cy="10" r="1" fill="${p.grid}"/></pattern>` : ''}
</defs>
<rect width="400" height="400" fill="url(#${id}bg)"/>
${p.grid ? `<rect width="400" height="400" fill="url(#${id}grid)"/>` : ''}
<g transform="translate(14 8)">
${p.glow ? `<g filter="url(#${id}glow)" opacity=".85"><circle cx="${n2[0]}" cy="${n2[1]}" r="26" fill="${p.g0}"/></g>` : ''}
<g stroke="${p.edge}" stroke-width="7" stroke-linecap="round" fill="none"><path d="M${rx} ${ry}L${n1[0]} ${n1[1]}L${n2[0]} ${n2[1]}M${n1[0]} ${n1[1]}L${n3[0]} ${n3[1]}M${n1[0]} ${n1[1]}L${n4[0]} ${n4[1]}"/></g>
<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="url(#${id}ring)" stroke-width="30" filter="url(#${id}sh)"/>
<path d="M ${pt(200, R)[0]} ${pt(200, R)[1]} A ${R} ${R} 0 0 1 ${pt(262, R)[0]} ${pt(262, R)[1]}" fill="none" stroke="#fff" stroke-opacity="${p.rh}" stroke-width="7" stroke-linecap="round" transform="translate(0 -9) translate(${cx} ${cy}) scale(.9) translate(${-cx} ${-cy})"/>
${sph([cx, cy], 21, 'n', p.hi)}
${sph(n1, 17, 'n', p.hi)}
${sph(n3, 13, 'n', p.hi)}
${sph(n4, 11, 'n', p.hi)}
${sph(n2, 26, 'g', p.ghi)}
</g></svg>`;
}
export const PAL = {
  A: { name: 'Cobalt', bg0: '#4A68FF', bg1: '#1530C4', ring0: '#FFFFFF', ring1: '#E4E9F8', ring2: '#B9C3E6', n0: '#FFFFFF', n1: '#C9D2EE', g0: '#7DFFC0', g1: '#10C878', edge: '#EAF0FF', shadow: '#0A1670', sy: 9, sb: 8, so: .45, hi: .85, ghi: .8, rh: .75 },
  B: { name: 'Paper', bg0: '#FFFFFF', bg1: '#E6EAF2', ring0: '#46567C', ring1: '#162648', ring2: '#07101F', n0: '#51628C', n1: '#0B1730', g0: '#5BFFB0', g1: '#0FC46E', edge: '#162648', shadow: '#0A1426', sy: 9, sb: 8, so: .28, hi: .5, ghi: .8, rh: .5, grid: 'rgba(10,20,38,.10)' },
  C: { name: 'Mint', bg0: '#6BFFB4', bg1: '#13CC72', ring0: '#2B3F6E', ring1: '#10203F', ring2: '#040A16', n0: '#3A4F82', n1: '#0A1428', g0: '#FFFFFF', g1: '#D9E4F5', edge: '#0E1C38', shadow: '#02341A', sy: 9, sb: 8, so: .4, hi: .45, ghi: .9, rh: .4 },
};
