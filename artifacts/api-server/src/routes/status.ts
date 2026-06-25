import { Router, type IRouter } from "express";

const router: IRouter = Router();

router.get("/status", (_req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(`<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Статус бота</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: #1a1a2e;
      color: #eee;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
    }
    .card {
      background: #16213e;
      border-radius: 16px;
      padding: 40px;
      text-align: center;
      width: 320px;
      box-shadow: 0 8px 32px rgba(0,0,0,0.4);
    }
    .icon { font-size: 56px; margin-bottom: 16px; }
    h1 { font-size: 22px; margin-bottom: 8px; }
    .result {
      margin: 20px 0;
      padding: 14px;
      border-radius: 10px;
      font-size: 15px;
      min-height: 50px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #0f3460;
    }
    button {
      background: #e94560;
      color: #fff;
      border: none;
      padding: 14px 36px;
      border-radius: 10px;
      font-size: 16px;
      cursor: pointer;
      transition: background 0.2s;
      width: 100%;
    }
    button:hover { background: #c73652; }
    button:disabled { background: #555; cursor: not-allowed; }
    .ok { color: #4ade80; }
    .err { color: #f87171; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">🤖</div>
    <h1>Статус бота</h1>
    <div class="result" id="result">Нажми кнопку для проверки</div>
    <button id="btn" onclick="check()">Проверить</button>
  </div>
  <script>
    async function check() {
      const btn = document.getElementById('btn');
      const result = document.getElementById('result');
      btn.disabled = true;
      btn.textContent = 'Проверяю...';
      result.className = 'result';
      result.textContent = '⏳ Проверяю...';
      try {
        const start = Date.now();
        const r = await fetch('/api/ping');
        const ms = Date.now() - start;
        if (r.ok) {
          const data = await r.json();
          const uptime = Math.floor(data.uptime);
          const h = Math.floor(uptime / 3600);
          const m = Math.floor((uptime % 3600) / 60);
          const s = uptime % 60;
          result.innerHTML = '<span class="ok">✅ Бот работает!<br/>Аптайм: ' + h + 'ч ' + m + 'м ' + s + 'с<br/>Пинг: ' + ms + 'мс</span>';
        } else {
          result.innerHTML = '<span class="err">❌ Бот не отвечает</span>';
        }
      } catch {
        result.innerHTML = '<span class="err">❌ Ошибка соединения</span>';
      }
      btn.disabled = false;
      btn.textContent = 'Проверить снова';
    }
  </script>
</body>
</html>`);
});

export default router;
