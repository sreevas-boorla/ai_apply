// Service Worker to manage session keys and communicate with content scripts
chrome.runtime.onInstalled.addListener(() => {
  console.log("AutoApply AI Copilot Extension Installed.");
});

// Listener for messages from popup or content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "saveToken") {
    chrome.storage.local.set({ authToken: request.token }, () => {
      sendResponse({ status: "success" });
    });
    return true; // Keep message channel open for asynchronous sendResponse
  }
  
  if (request.action === "getToken") {
    chrome.storage.local.get(["authToken"], (result) => {
      sendResponse({ token: result.authToken || null });
    });
    return true;
  }
});
