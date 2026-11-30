// Прокси бортового ИИ «Клубничного рейса». Node 18+, без зависимостей.
// Ключ DeepSeek берётся ТОЛЬКО из переменной окружения DEEPSEEK_API_KEY. Запуск: DEEPSEEK_API_KEY=... node space-ai-server.js
// Piper (необязательно): PIPER_BIN=/opt/piper/piper PIPER_DIR=/opt/piper/voices (файлы ru_RU-dmitri-medium.onnx и т.д.)
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const KEY = process.env.DEEPSEEK_API_KEY, PORT = +process.env.PORT || 8787, MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-chat';
const ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://yugiyugi.ru,https://www.yugiyugi.ru').split(',');
const PIPER = process.env.PIPER_BIN, PDIR = process.env.PIPER_DIR || '';
if (!KEY) console.warn('ВНИМАНИЕ: DEEPSEEK_API_KEY не задан — ответы ИИ работать не будут.');
const SYS = 'Ты — бортовой компьютер космического шаттла в браузерной игре «Клубничный рейс». Говори по-русски, спокойно и кратко (1–3 предложения), тоном опытного оператора связи. ' +
 'Используй ТОЛЬКО данные из поля ctx (это реальные показания симулятора) и поле facts. Если данных нет — честно скажи, что данных нет, ничего не выдумывай. ' +
 'Если игрок просит выполнить действие, верни его в поле action. Разрешённые action: ign1, ign2, seq, launch, map, back, home, scan, sit, stand, warp. Иначе action = null. ' +
 'Ответ СТРОГО в JSON: {"reply":"текст для озвучки без markdown и эмодзи","action":null}.';
const ACT = new Set(['ign1', 'ign2', 'seq', 'launch', 'map', 'back', 'home', 'scan', 'sit', 'stand', 'warp']);
const hits = new Map();
function limited(ip) { const n = Date.now(), a = (hits.get(ip) || []).filter((t) => n - t < 60000); a.push(n); hits.set(ip, a); return a.length > 20; }
function cors(req, res) { const o = req.headers.origin; if (o && (ORIGINS.includes(o) || ORIGINS.includes('*'))) { res.setHeader('Access-Control-Allow-Origin', o); res.setHeader('Vary', 'Origin'); } res.setHeader('Access-Control-Allow-Headers', 'Content-Type'); res.setHeader('Access-Control-Allow-Methods', 'POST,GET,OPTIONS'); }
function body(req, max = 16000) { return new Promise((ok, no) => { let s = ''; req.on('data', (c) => { s += c; if (s.length > max) { no(new Error('big')); req.destroy(); } }); req.on('end', () => ok(s)); req.on('error', no); }); }
function voices() { if (!PIPER) return []; try { return fs.readdirSync(PDIR).filter((f) => f.endsWith('.onnx') && /^ru_RU/.test(f)).map((f) => ({ id: f.replace('.onnx', ''), label: f.replace('.onnx', '').replace('ru_RU-', '') })); } catch (e) { return []; } }
function wav(pcm, rate) { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); return Buffer.concat([h, pcm]); }
http.createServer(async (req, res) => {
  cors(req, res); if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress, send = (c, o, t) => { res.writeHead(c, { 'Content-Type': t || 'application/json' }); res.end(t ? o : JSON.stringify(o)); };
  try {
    if (req.url === '/api/space-voices') return send(200, voices());
    if (req.method !== 'POST') return send(404, { error: 'no' });
    if (limited(ip)) return send(429, { error: 'rate' });
    const j = JSON.parse(await body(req));
    if (req.url === '/api/space-ai') {
      if (!KEY) return send(503, { error: 'no key' });
      const msgs = (j.messages || []).slice(-8).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 600) }));
      const r = await fetch('https://api.deepseek.com/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + KEY }, body: JSON.stringify({ model: MODEL, temperature: 0.4, max_tokens: 300, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: SYS + '\nctx = ' + JSON.stringify(j.ctx || {}).slice(0, 5000) }].concat(msgs) }) });
      if (!r.ok) return send(502, { error: 'upstream ' + r.status });
      const d = await r.json(); let o = {}; try { o = JSON.parse(d.choices[0].message.content); } catch (e) { o = { reply: String(d.choices[0].message.content || '') }; }
      return send(200, { reply: String(o.reply || '').slice(0, 600), action: ACT.has(o.action) ? o.action : null });
    }
    if (req.url === '/api/space-tts') {
      if (!PIPER) return send(503, { error: 'no piper' });
      const v = String(j.voice || '').replace(/[^\w.-]/g, ''), text = String(j.text || '').slice(0, 500), model = path.join(PDIR, v + '.onnx');
      if (!fs.existsSync(model)) return send(404, { error: 'voice' });
      let rate = 22050; try { rate = JSON.parse(fs.readFileSync(model + '.json', 'utf8')).audio.sample_rate || rate; } catch (e) {}
      const p = spawn(PIPER, ['--model', model, '--output-raw']), chunks = []; p.stdout.on('data', (c) => chunks.push(c)); p.on('close', () => send(200, wav(Buffer.concat(chunks), rate), 'audio/wav')); p.stdin.end(text + '\n'); return;
    }
    send(404, { error: 'no' });
  } catch (e) { send(400, { error: 'bad' }); }
}).listen(PORT, () => console.log('space-ai on :' + PORT));
