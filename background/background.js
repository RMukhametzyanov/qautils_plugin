// Service Worker - минимальный, так как копирование происходит через inspectedWindow

// Обработка сообщений (если понадобится в будущем)
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  // Основная логика копирования происходит в панели через inspectedWindow
  return false;
});
