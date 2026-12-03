// Состояние собранных данных
let collectedData = {
  rt_access_token: null,
  rt_access_token_expires: null,
  user_app_id: null,
  firebase: {
    project_id: "key-pwa-8a897",
    app_id: "1:17017491093:web:adb844f0caaf9f1b20d59c",
    api_key: "AIzaSyDaYnjfo8E1i1P7DrHPtEoNhlqBs_wsXwM",
    messaging_sender_id: "17017491093"
  },
  fcm_creds_file: "/config/scripts/rt_key/rt_fcm_creds.json",
  push_config: {
    server_heartbeat_interval: 30,
    client_heartbeat_interval: 60
  },
  config_version: 1,
  collected_at: null
};

// Подключение debugger к активной вкладке key.rt.ru
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.url.includes("key.rt.ru")) {
    console.log("Откройте key.rt.ru");
    return;
  }
  try {
    await chrome.debugger.attach({ tabId: tab.id }, "1.3");
    await chrome.debugger.sendCommand({ tabId: tab.id }, "Network.enable");
    console.log("Debugger подключён к вкладке", tab.id);
  } catch (e) {
    console.log("Ошибка подключения debugger:", e);
  }
});

// Обработка сетевых событий
chrome.debugger.onEvent.addListener(async (source, method, params) => {
  if (method !== "Network.responseReceived") return;

  const { response, requestId, type } = params;
  const url = response.url;

  // 1. Перехват авторизации — получаем accessToken
  if (url.includes("/identity/api/v1/authorization/login") && type === "xhr") {
    try {
      const body = await chrome.debugger.sendCommand(
        { tabId: source.tabId },
        "Network.getResponseBody",
        { requestId }
      );
      const json = JSON.parse(body.body);
      if (json.accessToken) {
        collectedData.rt_access_token = json.accessToken;
        collectedData.rt_access_token_expires = json.expiredAt;
        console.log("[RT Key] ✅ accessToken получен, истекает:", json.expiredAt);
        updateBadge("✅");
      }
    } catch (e) {
      console.error("Ошибка чтения ответа login:", e);
    }
  }

  // 2. Перехват регистрации push-токена — получаем userAppId
  if (url.includes("/notification/api/v1/push_token") && type === "xhr") {
    try {
      const body = await chrome.debugger.sendCommand(
        { tabId: source.tabId },
        "Network.getResponseBody",
        { requestId }
      );
      const json = JSON.parse(body.body);
      if (json.data && json.data.userAppId) {
        collectedData.user_app_id = json.data.userAppId;
        console.log("[RT Key] ✅ userAppId получен:", json.data.userAppId);
        updateBadge("✅✅");
      }
    } catch (e) {
      console.error("Ошибка чтения ответа push_token:", e);
    }
  }
});

// Обновление бейджа иконки
function updateBadge(text) {
  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({ color: "#4CAF50" });
}

// Обработка сообщений от popup
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "getStatus") {
    sendResponse({
      data: collectedData,
      hasToken: !!collectedData.rt_access_token,
      hasUserAppId: !!collectedData.user_app_id
    });
  }

  if (msg.action === "exportConfig") {
    exportToJson();
    sendResponse({ success: true });
  }

  if (msg.action === "reset") {
    collectedData.rt_access_token = null;
    collectedData.rt_access_token_expires = null;
    collectedData.user_app_id = null;
    collectedData.collected_at = null;
    updateBadge("");
    sendResponse({ success: true });
  }

  return true;
});

// Экспорт в JSON-файл
function exportToJson() {
  collectedData.collected_at = new Date().toISOString();

  const json = JSON.stringify(collectedData, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  chrome.downloads.download({
    url: url,
    filename: "rt_key_config.json",
    saveAs: true
  });

  console.log("[RT Key] Конфиг экспортирован");
}
