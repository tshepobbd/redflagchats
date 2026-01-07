# Firestore Security Rules Deployment Guide

## Problem
The feedback modal is showing "Missing or insufficient permissions" because Firestore security rules don't allow client-side access to the `feedback` and `Subscriptions` collections.

## Solution
Deploy the Firestore security rules using one of the methods below.

## Method 1: Firebase Console (Easiest)

1. Go to [Firebase Console](https://console.firebase.google.com/project/redflagchats/firestore/rules)
2. Click on "Firestore Database" in the left sidebar
3. Click on the "Rules" tab
4. Copy and paste the contents of `firestore.rules` file
5. Click "Publish" button

## Method 2: Firebase CLI

1. Install Firebase CLI (if not already installed):
   ```bash
   npm install -g firebase-tools
   ```

2. Login to Firebase:
   ```bash
   firebase login
   ```

3. Initialize Firebase in your project (if not already done):
   ```bash
   firebase init firestore
   ```
   - Select "Use an existing project"
   - Choose "redflagchats"
   - Use the default `firestore.rules` file

4. Deploy the rules:
   ```bash
   firebase deploy --only firestore:rules
   ```

## Method 3: Direct Copy-Paste

1. Open `firestore.rules` file
2. Copy all the contents
3. Go to Firebase Console → Firestore Database → Rules
4. Paste the rules
5. Click "Publish"

## What the Rules Do

- **Jobs collection**: Users can only read/write their own jobs (filtered by `user_id`)
- **Feedback collection**: Users can only read/create/update their own feedback document
- **Subscriptions collection**: Users can only read/update their own subscription
- **Default**: All other collections are denied by default for security

## Testing

After deploying, test by:
1. Signing in with a new account
2. The feedback modal should appear
3. Submitting feedback should work without permission errors

