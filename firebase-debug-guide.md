# Firebase Initialization Debug Guide

## Current Issue
Firebase Admin SDK is failing to initialize in Lambda, causing 503 errors on `/api/auth/exchange-oauth-token`.

## How to Check CloudWatch Logs

### Option 1: AWS Console
1. Go to AWS Console → CloudWatch → Log Groups
2. Find: `/aws/lambda/redflagchats-dev-api`
3. Click on the latest log stream
4. Look for messages containing:
   - "Firebase initialization failed"
   - "⚠️ Firebase"
   - "Invalid PEM formatted message"
   - "AUTH"

### Option 2: AWS CLI (if encoding works)
```bash
aws logs tail /aws/lambda/redflagchats-dev-api --since 10m --format short
```

## Common Issues and Fixes

### Issue 1: Private Key Format
**Symptom:** "Invalid PEM formatted message" or "Failed to parse private key"

**Cause:** The private key in `terraform.tfvars` has `\n` as literal text instead of actual newlines.

**Fix:** In `terraform.tfvars`, the private key should look like:
```hcl
firebase_private_key = "-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC...\n-----END PRIVATE KEY-----\n"
```

The `\n` should be literal newlines OR escaped `\\n` (which our code now handles).

### Issue 2: Missing Environment Variables
**Symptom:** "Firebase credentials not provided"

**Check:** Verify these are set in Terraform:
- `FIREBASE_PROJECT_ID`
- `FIREBASE_CLIENT_EMAIL`
- `FIREBASE_PRIVATE_KEY`

### Issue 3: Private Key Has Quotes
**Symptom:** Key parsing fails

**Fix:** Our code now strips quotes, but ensure the key in `terraform.tfvars` doesn't have extra quotes around it.

## Testing Locally

To test Firebase initialization locally:
```bash
cd backend
node -e "require('./config/firebase'); console.log('Firebase apps:', require('firebase-admin').apps.length)"
```

If it works locally but not in Lambda, the issue is with environment variable formatting.

## Next Steps

1. Check CloudWatch logs for the exact error message
2. Verify `terraform.tfvars` has the correct Firebase credentials
3. Run `terraform apply` to update Lambda environment variables
4. Test the login endpoint again

## Enhanced Logging

The updated code now logs:
- Whether environment variables are present
- Private key format validation
- Specific Firebase initialization errors

Check CloudWatch logs after the next deployment to see detailed error messages.

