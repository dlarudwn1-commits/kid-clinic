const g = async (u, o = {}) => { try { const r = await fetch(u, { signal: AbortSignal.timeout(40000), headers: { 'User-Agent': 'open-data-check/1.0' }, ...o }); return r; } catch (e) { return { status: 0, text: async () => e.message, headers: new Headers() }; } };
for (const id of ['15045016', '15096283', '15154916', '15045015']) for (const kind of ['fileData.do', 'standard.do', 'openapi.do']) {
  const r = await g(`https://www.data.go.kr/data/${id}/${kind}`); const t = await r.text(); const title = t.match(/<title>([^<]*)/)?.[1]?.trim();
  if (r.status !== 200 || /오류|error/i.test(title ?? '')) { console.log('PAGE', id, kind, r.status, title); continue; }
  console.log('PAGE', id, kind, r.status, title, [...new Set([...t.matchAll(/https?:\/\/[^\s"'<>)]*localdata[^\s"'<>)]*|https?:\/\/[^\s"'<>)]*\.(?:csv|zip|xlsx)|fn_fileDataDown\([^)]*\)/g)].map((m) => m[0]))].slice(0, 8).join(' '));
}
