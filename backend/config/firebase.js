const admin = require("firebase-admin");
const config = require("./config");

// HARDCODED FIREBASE CREDENTIALS (for development/testing)
// TODO: Move to environment variables or secrets manager for production
// To get your private key:
// 1. Go to Firebase Console → Project Settings → Service Accounts
// 2. Click "Generate New Private Key"
// 3. Open the JSON file and copy the "private_key" value (including BEGIN/END lines)
// 4. Paste it below, replacing the YOUR_PRIVATE_KEY_HERE section
const HARDCODED_FIREBASE_CONFIG = {
  projectId: "redflagchats",
  clientEmail: "firebase-adminsdk-fbsvc@redflagchats.iam.gserviceaccount.com",
  // Paste your full private key here (the entire value from the JSON file's "private_key" field)
  // Replace YOUR_PRIVATE_KEY_HERE with your actual private key from Firebase service account JSON
  privateKey: "-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQDPFgvathB9iS+C\nJL8LqkFCaHJnH10/ylmocXSzCWV2uhfxdGZIXM9Kt98tkZgOtAIkh88kVr2jSXF4\nqTAEz8n3SsgiWCGaFwlEkw9CZDYKSAVSX02m8zqzVRUlWw/RUkdXU6U/oyWXb6Iw\nPFrWnefbFsuy0Cf4EnW3kVtiG8q6lsCTF9419vcx4cOV0ux/u7Stm3qb50EI3Np1\nQGt4bsLbCjvEYx7zti7Ehu0WcIscwGsu1MNuW1RIgds3vKRMPuyNA7p267hMkKhm\nIDTzoZenVa0d4+yS0bDm3KSjGinKB7dt5sWLWrlBv4WG355b0HEohWhIKemC7Rv7\niosWdRrpAgMBAAECggEAEGJw6SrPBrOwOdaQ9AoSNEAhzxVs8hNfQSPK5TB44eoq\n40x/nDmVoBaItqkGlCE7aysAoWIoim8Q5ohSV4seMm3tBESfUfsBHXcaNblKikk0\n/JW0ReGIMzCn5eb8yyW8pcTlNfIBUyg+t5zK3iCru8qjrr/n7al+PVonlg1XXqhS\n2wgELofDSvGVmAv/Tsbxug2QTDRrTgb+jPscKR3ysclcC98ilb9eiT5KfrRiCr87\nte86dD3b+oe54JFOZeTXWQZClrZZm644+xyBuYPdCSTwm9ubZkIes8eoGTYMH3O9\na6f0lbOddkoWVZ9tJ50JG0N/dF/QbddzaAMLhFmI5QKBgQDuPpGTW5orVCLpw4R4\nGYMAPY+89BxRK1YmMxOR+5weSLpUUg6LkMEmwabBYr1affNzB2zeiHL1b41yCPQa\nZu8yu2f6v9M59/mbsAn8aktHIoLJnOrl92i50LzBrj8OknHtiHMvA0PBjUuTr6nO\na36eJY+R5mUQOKIZuW/noLFaFQKBgQDehQNWkFu+XYxEw7mogk0R8jXDRTzljKqt\n5BEFqctVO8AFZzzXxVr+Iaq6NgUuwzKzMwX4/lSt3vSc6KrxSwQNm5EURsSMGnba\nFvcc7L2uoa6mfdCQ6eidiGAmDtR/svg0DHXorUffp1evphLIRZ98bNGKAva17toS\nvNFPIKWWhQKBgFmAD9g31VbpqKQA20by7o+skM7/NZQYn6iCD5wL1b5avATpPqWX\nn7gbj7WejlvsbQSNiYyf3e/uFEj+rBUvDjUUyh8c6REh4xdlrpqwo875XAC5flUd\n+K21iPOJrg6fXUVKuVqz80RG/Fli6HuvTkXC/ohk8RqC7AKV80Ak0ftxAoGBANuQ\nzkFtQkmuDwmPQ7QFlry9jdU3jaZHzea14yH+b/eTdJ8gRkX2pBmc6NTDFwwUagOu\nthcCBlZmaGInpv1e8wnmVhp21dwVBO+ft4hgBa66NRZtkQ5c8D35Yj5LZdz3oLfj\nD7leukvy2LAmI+Rf5sYkrgILeJr+q0nP7IyyfxHtAoGBAOhW+6LhTzDr6x0Evhq8\n+EdVeE5d9DpPelGSbUhnbqAAJyAEKS0WvmBVVEQzvSaK2zIa+aB70D9d3gSw/v7C\n0yWUro8F9ptmEdzwLx71oTfqnS30sRMjY3H4YK1lNpw4l0GQLCgyFX16h7fYMi/6\nvkjDGdYNE4zE9vt9pcwPB9J0\n-----END PRIVATE KEY-----\n"
};

 
// Initialize Firebase Admin
if (!admin.apps.length) {
  // Try hardcoded config first, then fall back to environment variables
  const privateKey = HARDCODED_FIREBASE_CONFIG.privateKey.replace(/\\n/g, "\n").replace(/"/g, "").trim();
  const clientEmail = HARDCODED_FIREBASE_CONFIG.clientEmail;
  const projectId = HARDCODED_FIREBASE_CONFIG.projectId;
  
  // Only initialize if we have the required credentials
  if (privateKey && clientEmail && !privateKey.includes("YOUR_PRIVATE_KEY_HERE")) {
    const serviceAccount = {
      type: "service_account",
      project_id: projectId,
      private_key: privateKey,
      client_email: clientEmail,
    };

    try {
      // Validate private key format before initializing
      if (!privateKey.includes("BEGIN PRIVATE KEY")) {
        throw new Error("Private key does not contain 'BEGIN PRIVATE KEY' - check formatting");
      }
      
      // Check if key has proper newlines (should have multiple lines)
      const keyLines = privateKey.split("\n");
      if (keyLines.length < 3) {
        console.warn("⚠️ Private key appears to have no newlines - attempting to fix...");
        // Try to detect if we have literal \n that wasn't replaced
        if (privateKey.includes("\\n")) {
          throw new Error("Private key still contains literal \\n - newline replacement failed");
        }
      }
      
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: projectId,
      });
      console.log("✅ Firebase Admin initialized");
    } catch (error) {
      console.error("⚠️ Firebase initialization failed:", error.message);
      console.error("⚠️ Firebase error stack:", error.stack);
      console.error("⚠️ Private key preview (first 100 chars):", privateKey?.substring(0, 100));
      console.error("⚠️ Private key length:", privateKey?.length);
      console.error("⚠️ Private key has newlines:", privateKey?.includes("\n"));
      console.error("⚠️ Private key line count:", privateKey?.split("\n").length);
      // Don't throw - allow app to continue, but Firebase features won't work
    }
  } else {
    console.warn("⚠️ Firebase credentials not provided. Some features may not work.");
    console.warn("⚠️ Private key present:", !!privateKey);
    console.warn("⚠️ Client email present:", !!clientEmail);
    if (privateKey && privateKey.includes("YOUR_PRIVATE_KEY_HERE")) {
      console.warn("⚠️ You need to replace YOUR_PRIVATE_KEY_HERE with your actual Firebase private key in backend/config/firebase.js");
    }
  }
}

module.exports = admin;

