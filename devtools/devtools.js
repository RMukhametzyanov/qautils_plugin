// DevTools скрипт для создания панели QA Utils

chrome.devtools.panels.create(
  "QA Utils",
  chrome.runtime.getURL("icons/icon48.png"),
  chrome.runtime.getURL("devtools/panel/panel.html"),
  (panel) => {
    console.log("QA Utils панель создана");
  }
);
