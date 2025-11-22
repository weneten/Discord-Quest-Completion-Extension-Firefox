// Content script - injects the quest completion script and button into the Discord page

// Override navigator.userAgent in the page context
const script = document.createElement('script');
script.textContent = `
  Object.defineProperty(navigator, 'userAgent', {
    get: function() {
      return 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) discord/1.0.9149 Chrome/124.0.6367.243 Electron/30.1.0 Safari/537.36';
    }
  });
  
  Object.defineProperty(navigator, 'platform', {
    get: function() {
      return 'Win32';
    }
  });
`;
document.documentElement.appendChild(script);
script.remove();

// Inject the main quest completion script
function injectQuestScript() {
  const s = document.createElement('script');
  // Keep path in sync with manifest web_accessible_resources entry
  s.src = browser.runtime.getURL('injected.js');
  s.onload = function() {
    this.remove();
  };
  (document.head || document.documentElement).appendChild(s);
}

// Add the "Run Quest Code" button to the page
function addQuestButton() {
  // Check if button already exists
  if (document.getElementById('quest-runner-btn')) return;
  
  const button = document.createElement('button');
  button.id = 'quest-runner-btn';
  button.textContent = '🚀 Run Quest Code';
  button.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    z-index: 999999;
    padding: 12px 24px;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: bold;
    cursor: pointer;
    box-shadow: 0 4px 15px rgba(102, 126, 234, 0.4);
    transition: all 0.3s ease;
  `;
  
  button.onmouseover = function() {
    this.style.transform = 'translateY(-2px)';
    this.style.boxShadow = '0 6px 20px rgba(102, 126, 234, 0.6)';
  };
  
  button.onmouseout = function() {
    this.style.transform = 'translateY(0)';
    this.style.boxShadow = '0 4px 15px rgba(102, 126, 234, 0.4)';
  };
  
  button.onclick = function() {
    console.log('🚀 Discord Quest Completer - Starting...');
    
    // Dispatch custom event that the injected script will listen for
    window.dispatchEvent(new CustomEvent('runQuestCompleter'));
    
    // Visual feedback
    this.textContent = '⏳ Running...';
    this.style.background = 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)';
    
    setTimeout(() => {
      this.textContent = '✅ Check Console (F12)';
      setTimeout(() => {
        this.textContent = '🚀 Run Quest Code';
        this.style.background = 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
      }, 3000);
    }, 1000);
  };
  
  document.body.appendChild(button);
}

// Wait for page to load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

function init() {
  injectQuestScript();
  
  // Add button with slight delay to ensure page is ready
  setTimeout(addQuestButton, 1000);
  
  // Re-add button if it gets removed (e.g., page navigation)
  const observer = new MutationObserver(() => {
    if (!document.getElementById('quest-runner-btn')) {
      addQuestButton();
    }
  });
  
  observer.observe(document.body, { childList: true, subtree: true });
}

console.log('Discord Quest Completer (Firefox) - Content script loaded');
