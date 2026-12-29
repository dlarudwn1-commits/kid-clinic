import qrcode from 'qrcode-generator';

/** 주소를 QR 그림(SVG)으로. 여백 네 칸을 둔다. */
export function qrCells(text) {
  const q = qrcode(0, 'L');
  q.addData(text, 'Byte');
  q.make();
  const n = q.getModuleCount();
  const dark = []; // [x, y, 이어진 길이]
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (q.isDark(y, x)) { let w = 1; while (x + w < n && q.isDark(y, x + w)) w += 1; dark.push([x, y, w]); x += w; }
  return { n, dark };
}

export function qrSvg(text, label) {
  const { n, dark } = qrCells(text);
  return `<svg class="qr" viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="${label}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="#14231E" d="${dark.map(([x, y, w]) => `M${x + 4} ${y + 4}h${w}v1h-${w}z`).join('')}"/></svg>`;
}
