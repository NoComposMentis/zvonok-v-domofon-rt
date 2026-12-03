// Чтение Firebase Installation ID из IndexedDB
async function readFirebaseData() {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open("firebase-installations-database");
      
      request.onsuccess = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains("firebase-installations-store")) {
          resolve(null);
          return;
        }
        
        const tx = db.transaction("firebase-installations-store", "readonly");
        const store = tx.objectStore("firebase-installations-store");
        const getAll = store.getAll();
        
        getAll.onsuccess = () => {
          const records = getAll.result;
          if (records.length > 0) {
            const rec = records[0];
            resolve({
              fid: rec.fid,
              fis_auth_token: rec.authToken?.token,
              refresh_token: rec.refreshToken,
              creation_time: rec.authToken?.creationTime,
              expires_in: rec.authToken?.expiresIn
            });
          } else {
            resolve(null);
          }
        };
      };
      
      request.onerror = () => resolve(null);
    } catch (e) {
      console.error("[RT Key] Ошибка чтения IndexedDB:", e);
      resolve(null);
    }
  });
}

// Чтение userAppId из localStorage (альтернативный источник)
function readUserAppIdFromStorage() {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      const value = localStorage.getItem(key);
      // Ищем UUID-подобные строки
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
        return value;
      }
    }
  } catch (e) {
    console.error("[RT Key] Ошибка чтения localStorage:", e);
  }
  return null;
}

// Отправка данных в background при загрузке страницы
window.addEventListener("load", async () => {
  const firebaseData = await readFirebaseData();
  const userAppId = readUserAppIdFromStorage();
  
  if (firebaseData || userAppId) {
    chrome.runtime.sendMessage({
      action: "updateExtraData",
      firebaseData,
      userAppId
    });
  }
});
