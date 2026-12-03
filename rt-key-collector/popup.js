document.addEventListener("DOMContentLoaded", async () => {
  const statusEl = document.getElementById("status");
  const exportBtn = document.getElementById("exportBtn");
  const resetBtn = document.getElementById("resetBtn");

  // Запрос текущего статуса
  const response = await chrome.runtime.sendMessage({ action: "getStatus" });
  const { data, hasToken, hasUserAppId } = response;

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
  } else {
    statusEl.className = "status empty";
    statusEl.innerHTML = `❌ Нет данных<br>
      <small>Войдите на key.rt.ru</small>`;
  }

  // Кнопка экспорта
  exportBtn.addEventListener("click", async () => {
    await chrome.runtime.sendMessage({ action: "exportConfig" });
    statusEl.innerHTML += "<br>📥 Файл скачивается...";
  });

  // Кнопка сброса
  resetBtn.addEventListener("click", async () => {
    await chrome.runtime.sendMessage({ action: "reset" });
    location.reload();
  });
});
