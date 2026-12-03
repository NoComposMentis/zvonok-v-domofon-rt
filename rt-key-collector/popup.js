document.addEventListener("DOMContentLoaded", async () => {
  const statusEl = document.getElementById("status");
  const exportBtn = document.getElementById("exportBtn");
  const resetBtn = document.getElementById("resetBtn");
  const attachBtn = document.getElementById("attachBtn"); // новая кнопка

  // Запрос статуса
  const response = await chrome.runtime.sendMessage({ action: "getStatus" });
  const { data, hasToken, hasUserAppId, debuggerAttached } = response;

  // Обновление UI
  if (hasToken && hasUserAppId) {
    statusEl.className = "status ok";
    statusEl.innerHTML = `✅ Все данные собраны<br>
      <small>accessToken истекает: ${data.rt_access_token_expires || "—"}</small>`;
    exportBtn.disabled = false;
  } else if (hasToken || hasUserAppId) {
    statusEl.className = "status partial";
    statusEl.innerHTML = `⏳ Частично собрано:<br>
      • accessToken: ${hasToken ? "✅" : "❌"}<br>
      • userAppId: ${hasUserAppId ? "✅" : "❌"}`;
    exportBtn.disabled = true;
  } else {
    statusEl.className = "status empty";
    statusEl.innerHTML = `❌ Нет данных<br>
      <small>Debugger: ${debuggerAttached ? "подключён" : "не подключён"}</small>`;
    exportBtn.disabled = true;
  }

  // Кнопка подключения debugger
  if (attachBtn) {
    attachBtn.addEventListener("click", async () => {
      statusEl.innerHTML = "⏳ Подключение debugger...";
      const resp = await chrome.runtime.sendMessage({ action: "attachDebugger" });
      if (resp.success) {
        statusEl.innerHTML = "🔍 Debugger подключён. Теперь войдите на key.rt.ru заново.";
      } else {
        statusEl.innerHTML = `❌ Ошибка: ${resp.error}`;
      }
    });
  }

  exportBtn.addEventListener("click", async () => {
    await chrome.runtime.sendMessage({ action: "exportConfig" });
    statusEl.innerHTML += "<br>📥 Файл скачивается...";
  });

  resetBtn.addEventListener("click", async () => {
    await chrome.runtime.sendMessage({ action: "reset" });
    location.reload();
  });
});
