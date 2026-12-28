// GenRank.com API v2 읽기. 키는 서버(GitHub Actions)에서만 쓴다.
const BASE = 'https://www.genrank.com/api/v2';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function createClient(key, { fetchImpl = fetch, wait = sleep } = {}) {
  if (!key) throw new Error('GENRANK_API_KEY가 없습니다.');
  return async function get(path, params = {}) {
    const url = `${BASE}${path}?${new URLSearchParams({ language: 'ko', ...params })}`;
    for (let attempt = 1; ; attempt += 1) {
      const res = await fetchImpl(url, { headers: { Authorization: `Bearer ${key}` } });
      if (res.ok) {
        if (res.headers.get('x-ratelimit-remaining') === '0') {
          await wait(Math.min(Math.max(Number(res.headers.get('x-ratelimit-reset')) * 1000 - Date.now(), 0) + 1000, 61_000));
        }
        return res.json();
      }
      const body = await res.json().catch(() => ({}));
      // 하루·한 달 한도를 다 쓴 경우는 기다려도 풀리지 않으므로 바로 멈춘다.
      const retryable = (res.status === 429 && body.code === 'RATE_LIMITED') || res.status === 503;
      if (!retryable || attempt >= 4) throw new Error(`GenRank ${res.status} ${body.code ?? ''} ${path}`);
      await wait(Math.min(Number(res.headers.get('retry-after') ?? 5) + 1, 61) * 1000);
    }
  };
}

/** 답변 원문은 버리고 이름, '몇 개 AI 답에 나왔는지', AI별로 말한 순서(by)만 남긴다. */
export function summarizeResults(result) {
  const answered = result.responses.filter((r) => r.status === 'ok');
  const names = new Map();
  for (const r of answered) {
    for (const e of new Map((r.entities ?? []).map((x) => [x.id, x])).values()) {
      const cur = names.get(e.id) ?? { slug: e.slug, name: e.name, answers: 0 };
      cur.answers += 1;
      names.set(e.id, cur);
    }
  }
  const by = answered.map((r) => [r.model_id, [...new Set((r.entities ?? []).map((e) => names.get(e.id).slug))]]);
  return { week: result.week_start, question: result.question.text, answers: answered.length, names: [...names.values()].sort((a, b) => a.name.localeCompare(b.name, 'ko')), by };
}
