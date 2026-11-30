// Вариант для Cloudflare Workers: секрет DEEPSEEK_API_KEY задаётся командой `wrangler secret put DEEPSEEK_API_KEY` (в коде ключа нет).
const SYS = 'Ты — бортовой компьютер шаттла в игре «Клубничный рейс». Отвечай по-русски, кратко, только по данным ctx. Верни JSON {"reply":"...","action":null}; action из: ign1,ign2,seq,launch,map,back,home,scan,sit,stand,warp.';
const ACT = ['ign1', 'ign2', 'seq', 'launch', 'map', 'back', 'home', 'scan', 'sit', 'stand', 'warp'];
export default { async fetch(req, env) {
  const h = { 'Access-Control-Allow-Origin': env.ORIGIN || 'https://yugiyugi.ru', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h }); if (req.method !== 'POST') return new Response('{}', { status: 404, headers: h });
  const j = await req.json(); const msgs = (j.messages || []).slice(-8).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 600) }));
  const r = await fetch('https://api.deepseek.com/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.DEEPSEEK_API_KEY }, body: JSON.stringify({ model: 'deepseek-chat', temperature: 0.4, max_tokens: 300, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: SYS + '\nctx = ' + JSON.stringify(j.ctx || {}).slice(0, 5000) }].concat(msgs) }) });
  if (!r.ok) return new Response('{"error":"upstream"}', { status: 502, headers: h }); const d = await r.json(); let o = {}; try { o = JSON.parse(d.choices[0].message.content); } catch (e) { o = { reply: d.choices[0].message.content }; }
  return new Response(JSON.stringify({ reply: String(o.reply || '').slice(0, 600), action: ACT.includes(o.action) ? o.action : null }), { headers: h });
} };
