for (const k of ['general_restaurants', 'rest_cafes']) {
  const t = Date.now(); const r = await fetch(`https://file.localdata.go.kr/file/${k}/info`, { signal: AbortSignal.timeout(200000), headers: { 'User-Agent': 'open-data-check/1.0' } }).catch((e) => (console.log('F', k, e.message), null)); if (!r) continue;
  console.log('F', k, r.status, r.headers.get('content-type'), r.headers.get('content-length'), r.headers.get('content-disposition'));
  const b = []; let n = 0; for await (const c of r.body) { if (n < 6000) b.push(c); n += c.length; }
  const h = Buffer.concat(b); let s; for (const enc of ['utf-8', 'euc-kr']) { s = new TextDecoder(enc).decode(h.subarray(0, 3000)); if (!s.includes('\ufffd\ufffd')) break; }
  console.log('F', k, 'bytes', n, 'ms', Date.now() - t); console.log('H', s.slice(0, 1500).replace(/\r?\n/g, ' ⏎ '));
}
