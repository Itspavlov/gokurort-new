# Бортовой ИИ — сервер
1. `DEEPSEEK_API_KEY=ваш_ключ node space-ai-server.js` (Node 18+). Ключ только в окружении сервера.
2. Проксируйте `/api/space-ai`, `/api/space-tts`, `/api/space-voices` с сайта на порт 8787 (nginx `location /api/ { proxy_pass http://127.0.0.1:8787; }`) или задайте в странице `window.SPAI_URL`.
3. Piper (по желанию): положите ru_RU-*.onnx(+.json) в PIPER_DIR, задайте PIPER_BIN — голоса появятся в списке. Без Piper работают голоса браузера (Web Speech).
4. Cloudflare: `worker.js` + `wrangler secret put DEEPSEEK_API_KEY`.
