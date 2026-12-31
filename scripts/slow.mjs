const key = (process.env.DATA_GO_KR_KEY ?? '').replace(/\s/g, '');
for (const [n, m] of [['AptTrade', 'getRTMSDataSvcAptTrade'], ['AptTradeDev', 'getRTMSDataSvcAptTradeDev'], ['RHTrade', 'getRTMSDataSvcRHTrade']]) {
  const t = Date.now(); try { const r = await fetch(`https://apis.data.go.kr/1613000/RTMSDataSvc${n}/${m}?${new URLSearchParams({ serviceKey: key, LAWD_CD: '11350', DEAL_YMD: '202611', numOfRows: '1000', pageNo: '1' })}`, { signal: AbortSignal.timeout(30000) }); const x = await r.text();
    console.log('R', n, r.status, Date.now() - t, 'ms', x.match(/<totalCount>\d+/)?.[0], x.replaceAll(key, '').replace(/\s+/g, ' ').slice(0, 900)); } catch (e) { console.log('R', n, 'ERR', e.cause?.code ?? e.name); }
  await new Promise((s) => setTimeout(s, 3000));
}
