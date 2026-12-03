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

let debuggerAttached = false;
let currentTabId = null;

// Обработка сетевых событий от debugger
chrome.debugger.onEvent.addListener(async (source, method, params) => {
  if (method !== "Network.responseReceived") return;

  const { response, requestId, type } = params;
  const url = response.url;
  console.log("[RT Key] Перехвачен запрос:", url, "type:", type);

  // 1. Перехват авторизации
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
      console.error("[RT Key] Ошибка чтения login:", e);
    }
  }

  // 2. Перехват регистрации push-токена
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
      console.error("[RT Key] Ошибка чтения push_token:", e);
    }
  }
});

chrome.debugger.onDetach.addListener((source) => {
  console.log("[RT Key] Debugger отключён от вкладки", source.tabId);
  debuggerAttached = false;
});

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
      hasUserAppId: !!collectedData.user_app_id,
      debuggerAttached
    });
  }

  if (msg.action === "attachDebugger") {
    attachDebugger().then(() => {
      sendResponse({ success: true });
    }).catch(e => {
      sendResponse({ success: false, error: e.message });
    });
    return true; // асинхронный ответ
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

async function attachDebugger() {
  // Найти вкладку с key.rt.ru
  const tabs = await chrome.tabs.query({ url: "https://key.rt.ru/*" });
  if (tabs.length === 0) {
    throw new Error("Вкладка key.rt.ru не найдена. Откройте сайт.");
  }
  
  const tab = tabs[0];
  currentTabId = tab.id;
  
  try {
    await chrome.debugger.attach({ tabId: tab.id }, "1.3");
    await chrome.debugger.sendCommand({ tabId: tab.id }, "Network.enable");
    debuggerAttached = true;
    console.log("[RT Key] ✅ Debugger подключён к вкладке", tab.id);
    updateBadge("🔍");
  } catch (e) {
    console.error("[RT Key] Ошибка подключения debugger:", e);
    throw e;
  }
}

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
