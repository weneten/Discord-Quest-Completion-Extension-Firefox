// Background script for Firefox - handles User-Agent spoofing
const DISCORD_DESKTOP_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) discord/1.0.9149 Chrome/124.0.6367.243 Electron/30.1.0 Safari/537.36";

// Modify User-Agent for Discord requests
browser.webRequest.onBeforeSendHeaders.addListener(
  function(details) {
    const headers = details.requestHeaders;
    
    // Find and modify User-Agent header
    for (let i = 0; i < headers.length; i++) {
      if (headers[i].name.toLowerCase() === "user-agent") {
        headers[i].value = DISCORD_DESKTOP_UA;
        break;
      }
    }
    
    return { requestHeaders: headers };
  },
  {
    urls: [
      "*://*.discord.com/*",
      "*://discord.com/*"
    ]
  },
  ["blocking", "requestHeaders"]
);

console.log("Discord Quest Completer (Firefox) - Background script loaded");
