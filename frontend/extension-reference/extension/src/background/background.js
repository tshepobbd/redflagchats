// Background service worker for Chrome extension

console.log("[BACKGROUND] Service worker initialized");

// Listen for messages from popup and tab
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log("[BACKGROUND] Received message:", request);

  if (request.action === "signIn") {
    handleSignIn(sendResponse);
    return true; // Indicates we will send a response asynchronously
  }

  if (request.action === "openTab") {
    handleOpenTab(sendResponse);
    return true;
  }

  if (request.action === "redirectToGoogle") {
    // Handle redirect if needed
    console.log("[BACKGROUND] Redirect to Google requested");
  }
});

async function handleSignIn(sendResponse) {
  try {
    console.log("[BACKGROUND] Starting Google sign-in...");

    // Use launchWebAuthFlow which works in both Chrome and Edge
    // This is more reliable than getAuthToken which has Edge compatibility issues
    let token;
    
    // Try getAuthToken first for Chrome (faster if it works)
    try {
      token = await new Promise((resolve, reject) => {
        chrome.identity.getAuthToken({ interactive: true }, (token) => {
          if (chrome.runtime.lastError) {
            // If getAuthToken fails (e.g., in Edge), fall through to launchWebAuthFlow
            reject(new Error(chrome.runtime.lastError.message));
          } else {
            resolve(token);
          }
        });
      });
      console.log("[BACKGROUND] OAuth token obtained via getAuthToken");
    } catch (error) {
      // Fallback to launchWebAuthFlow (works in both Chrome and Edge)
      console.log("[BACKGROUND] getAuthToken failed, using launchWebAuthFlow:", error.message);
      token = await launchWebAuthFlow();
      console.log("[BACKGROUND] OAuth token obtained via launchWebAuthFlow");
    }

    // Fetch user info from Google API
    const userInfo = await fetchUserInfo(token);

    console.log("[BACKGROUND] User info fetched:", userInfo.email);

    // Store user in Chrome storage
    chrome.storage.local.set({ user: userInfo });

    sendResponse({ user: userInfo });
  } catch (error) {
    console.error("[BACKGROUND] Sign-in error:", error);
    
    // If it's a redirect_uri_mismatch error, include helpful info
    let errorMessage = error.message;
    if (error.message.includes("redirect_uri") || error.message.includes("mismatch")) {
      const redirectUrl = chrome.identity.getRedirectURL();
      const extensionId = chrome.runtime.id;
      errorMessage = `Redirect URI mismatch. Add this to Google Cloud Console:\n${redirectUrl}\nOr: chrome-extension://${extensionId}/\nOr: https://${extensionId}.chromiumapp.org/`;
      console.error("[BACKGROUND] Redirect URL needed:", redirectUrl);
      console.error("[BACKGROUND] Extension ID:", extensionId);
    }
    
    sendResponse({ error: errorMessage });
  }
}

async function launchWebAuthFlow() {
  // Get OAuth2 client ID from manifest
  const manifest = chrome.runtime.getManifest();
  const clientId = manifest.oauth2?.client_id;
  
  if (!clientId) {
    throw new Error("OAuth2 client ID not found in manifest");
  }

  // Build the OAuth URL
  const redirectUrl = chrome.identity.getRedirectURL();
  const extensionId = chrome.runtime.id;
  const scopes = manifest.oauth2?.scopes || ["openid", "email", "profile"];
  const scope = scopes.join(" ");
  
  // Log the redirect URL prominently so user can add it to Google Cloud Console
  console.log("========================================");
  console.log("[BACKGROUND] ⚠️ REDIRECT URL CONFIGURATION REQUIRED ⚠️");
  console.log("[BACKGROUND] Extension ID:", extensionId);
  console.log("[BACKGROUND] Redirect URL:", redirectUrl);
  console.log("[BACKGROUND] Alternative format (Chrome): chrome-extension://" + extensionId + "/");
  console.log("[BACKGROUND] Alternative format (Edge): https://" + extensionId + ".chromiumapp.org/");
  console.log("[BACKGROUND] Add ONE of these URLs to Google Cloud Console OAuth2 settings");
  console.log("========================================");
  
  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
    `client_id=${encodeURIComponent(clientId)}&` +
    `response_type=token&` +
    `redirect_uri=${encodeURIComponent(redirectUrl)}&` +
    `scope=${encodeURIComponent(scope)}`;

  console.log("[BACKGROUND] Launching web auth flow with redirect:", redirectUrl);

  // Launch the OAuth flow
  return new Promise((resolve, reject) => {
    chrome.identity.launchWebAuthFlow(
      {
        url: authUrl,
        interactive: true,
      },
      (responseUrl) => {
        if (chrome.runtime.lastError) {
          const errorMsg = chrome.runtime.lastError.message;
          // If it's a redirect URI error, include the redirect URL in the error
          if (errorMsg.includes("redirect_uri") || errorMsg.includes("mismatch")) {
            const redirectUrl = chrome.identity.getRedirectURL();
            const extensionId = chrome.runtime.id;
            reject(new Error(`Redirect URI mismatch. Add this to Google Cloud Console: ${redirectUrl} (or chrome-extension://${extensionId}/ or https://${extensionId}.chromiumapp.org/)`));
          } else {
            reject(new Error(errorMsg));
          }
          return;
        }

        if (!responseUrl) {
          reject(new Error("No response URL received"));
          return;
        }

        // Extract access token from the response URL
        // Format: redirectUrl#access_token=TOKEN&token_type=Bearer&expires_in=3600
        const urlParams = new URLSearchParams(responseUrl.split("#")[1]);
        const accessToken = urlParams.get("access_token");

        if (!accessToken) {
          reject(new Error("No access token in response"));
          return;
        }

        console.log("[BACKGROUND] Access token extracted from redirect");
        resolve(accessToken);
      }
    );
  });
}

async function fetchUserInfo(token) {
  try {
    const response = await fetch(
      `https://www.googleapis.com/oauth2/v2/userinfo?access_token=${token}`
    );

    if (!response.ok) {
      throw new Error("Failed to fetch user info");
    }

    const userData = await response.json();
    return {
      email: userData.email,
      name: userData.name,
      picture: userData.picture,
      id: userData.id,
    };
  } catch (error) {
    console.error("[BACKGROUND] Error fetching user info:", error);
    throw error;
  }
}

function handleOpenTab(sendResponse) {
  try {
    chrome.tabs.create(
      {
        url: chrome.runtime.getURL("tab.html"),
      },
      (tab) => {
        if (chrome.runtime.lastError) {
          sendResponse({ error: chrome.runtime.lastError.message });
        } else {
          sendResponse({ success: true, tabId: tab.id });
        }
      }
    );
  } catch (error) {
    sendResponse({ error: error.message });
  }
}

