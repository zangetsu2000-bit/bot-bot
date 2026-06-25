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
      width: 340px;
      box-shadow: 0 8px 32px rgba(0,0,0,0.4);
    }
    .icon { font-size: 56px; margin-bottom: 16px; }
    h1 { font-size: 22px; margin-bottom: 8px; }
    .result {
      margin: 20px 0;
      padding: 14px;
      border-radius: 10px;
      font-size: 15px;
      min-height: 60px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #0f3460;
      line-height: 1.6;
    }
    .buttons { display: flex; gap: 10px; }
    button {
      background: #e94560;
      color: #fff;
      border: none;
      padding: 14px;
      border-radius: 10px;
      font-size: 15px;
      cursor: pointer;
      transition: background 0.2s;
      flex: 1;
    }
    button:hover { background: #c73652; }
    button:disabled { background: #555; cursor: not-allowed; }
    #toggleBtn { background: #0f3460; font-size: 13px; }
    #toggleBtn:hover { background: #1a4a80; }
    #toggleBtn.active { background: #1a5c2e; }
    #toggleBtn.active:hover { background: #236b38; }
    .ok { color: #4ade80; }
    .err { color: #f87171; }
    .countdown {
      margin-top: 12px;
      font-size: 12px;
      color: #888;
      min-height: 18px;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">🤖</div>
    <h1>Статус бота</h1>
    <div class="result" id="result">Нажми кнопку для проверки</div>
    <div class="buttons">
      <button id="btn" onclick="check()">Проверить</button>
      <button id="toggleBtn" onclick="toggleAuto()">🔄 Авто: выкл</button>
    </div>
    <div class="countdown" id="countdown"></div>
  </div>
  <script>
    let autoTimer = null;
    let countdownTimer = null;
    let nextIn = 30;

    async function check() {
      const btn = document.getElementById('btn');
      const result = document.getElementById('result');
      btn.disabled = true;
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
    }

    function toggleAuto() {
      const toggleBtn = document.getElementById('toggleBtn');
      const countdown = document.getElementById('countdown');
      if (autoTimer) {
        clearInterval(autoTimer);
        clearInterval(countdownTimer);
        autoTimer = null;
        countdownTimer = null;
        toggleBtn.textContent = '🔄 Авто: выкл';
        toggleBtn.classList.remove('active');
        countdown.textContent = '';
      } else {
        check();
        nextIn = 30;
        autoTimer = setInterval(() => { check(); nextIn = 30; }, 30000);
        countdownTimer = setInterval(() => {
          nextIn--;
          countdown.textContent = 'Следующая проверка через ' + nextIn + ' сек';
          if (nextIn <= 0) nextIn = 30;
        }, 1000);
        toggleBtn.textContent = '⏸ Авто: вкл';
        toggleBtn.classList.add('active');
        countdown.textContent = 'Следующая проверка через 30 сек';
      }
    }
  </script>
</body>
</html>`);
});

export default router;
