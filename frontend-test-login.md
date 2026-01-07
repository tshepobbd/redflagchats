# Frontend Login Testing Guide

## Updated Configuration

The frontend has been updated to use the API Gateway endpoint directly (since CloudFront has 403 issues).

### API Configuration
- **Base URL:** `https://dj6d0fsl79.execute-api.us-east-1.amazonaws.com/dev`
- **Exchange OAuth Token Endpoint:** `${API_BASE_URL}/api/auth/exchange-oauth-token`

### Changes Made

1. **Updated `frontend/chrome-extension/extension/src/config/api.js`:**
   - Changed from CloudFront URL to API Gateway URL
   - Added `/dev` stage prefix (required for API Gateway HTTP API v2)

2. **Updated `frontend/chrome-extension/extension/src/public/manifest.json`:**
   - Added API Gateway domain to CSP `connect-src` directive
   - Allows: `https://*.execute-api.us-east-1.amazonaws.com` and specific endpoint

### Testing Steps

1. **Rebuild the extension:**
   ```bash
   cd frontend/chrome-extension/extension
   npm run build
   ```

2. **Reload the extension in Chrome:**
   - Go to `chrome://extensions/`
   - Click "Reload" on the Red Flags Detector extension

3. **Test the login flow:**
   - Open the extension side panel
   - Click "Sign in with Google"
   - Complete the OAuth flow
   - The frontend should:
     - Get OAuth token from Chrome Identity
     - Exchange it for Firebase custom token via `/dev/api/auth/exchange-oauth-token`
     - Sign in to Firebase with the custom token
     - User should appear in Firebase Auth console

### Expected Flow

1. User clicks "Sign in with Google"
2. Background script gets OAuth token via `chrome.identity`
3. Frontend calls `POST /dev/api/auth/exchange-oauth-token` with:
   ```json
   {
     "oauthToken": "...",
     "email": "user@example.com"
   }
   ```
4. Backend:
   - Verifies OAuth token with Google
   - Gets/creates Firebase user
   - Returns Firebase custom token
5. Frontend signs in to Firebase with custom token
6. User is authenticated and can use the app

### Troubleshooting

- **CORS Error:** Check that API Gateway endpoint is in manifest CSP
- **404 Error:** Verify the endpoint path includes `/dev` prefix
- **500 Error:** Check CloudWatch logs for Lambda errors
- **Firebase Auth Error:** Verify Firebase service account has correct permissions

### Console Logs to Watch

- `[HOME] Starting Google sign in via Chrome Identity...`
- `[HOME] Exchanging OAuth token for Firebase custom token...`
- `[HOME] Firebase custom token received`
- `[HOME] Firebase authentication successful: user@example.com`
- `[HOME] User should now appear in Firebase Auth console`

