# Fix Firebase Private Key Issue

## Problem
The private key in Lambda is only **57 characters** (should be ~1600+ characters). This means `terraform.tfvars` has a placeholder instead of the actual key.

## Solution

### Step 1: Get Your Firebase Service Account Key

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project: **redflagchats**
3. Go to **Project Settings** (gear icon) → **Service Accounts**
4. Click **Generate New Private Key**
5. Download the JSON file

### Step 2: Extract the Private Key

Open the downloaded JSON file. You'll see something like:

```json
{
  "type": "service_account",
  "project_id": "redflagchats",
  "private_key_id": "...",
  "private_key": "-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC...\n-----END PRIVATE KEY-----\n",
  "client_email": "firebase-adminsdk-fbsvc@redflagchats.iam.gserviceaccount.com",
  ...
}
```

**Copy the entire `private_key` value** (including the BEGIN/END lines and all the content in between).

### Step 3: Update terraform.tfvars

Open `terraform/terraform.tfvars` and replace the `firebase_private_key` value:

```hcl
firebase_private_key = "-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC...\n-----END PRIVATE KEY-----\n"
```

**Important:**
- Keep the `\n` characters (they represent newlines)
- Include the entire key (should be ~1600+ characters)
- Don't add extra quotes
- The key should start with `-----BEGIN PRIVATE KEY-----` and end with `-----END PRIVATE KEY-----`

### Step 4: Apply Changes

```bash
cd terraform
terraform apply
```

This will update the Lambda environment variable with the correct private key.

### Step 5: Verify

After `terraform apply`, test the login again. Check CloudWatch logs - you should see:
- ✅ Firebase Admin initialized
- Private key length: ~1600+ characters
- No "Invalid PEM formatted message" error

## Current Status

From the logs:
- ❌ Private key length: **57** (should be ~1600+)
- ❌ Private key appears to be placeholder text
- ✅ All environment variables are set
- ✅ Newline replacement is working

The fix is simply to put the **full private key** in `terraform.tfvars`.

