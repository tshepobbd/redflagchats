# Health Endpoint - Postman Configuration

## Option 1: API Gateway (Direct) ✅ FIXED
**URL:** `https://dj6d0fsl79.execute-api.us-east-1.amazonaws.com/dev/health`

**Method:** `GET`

**Headers:** None required

**Body:** None

**Note:** The route now handles both `/health` and `/dev/health` paths. After redeploying, this should work!

---

## Option 2: CloudFront (Recommended for production)
**URL:** `https://dcuf6xhwx2g83.cloudfront.net/dev/health`

**Method:** `GET`

**Headers:** None required

**Body:** None

---

## Expected Response

**Success (200 OK):**
```json
{
  "status": "OK",
  "timestamp": "2026-01-06T17:00:00.000Z"
}
```

**Error (500 Internal Server Error):**
- Empty response body
- Check CloudWatch logs for details

---

## Postman Setup Steps

1. Open Postman
2. Create a new request
3. Set method to **GET**
4. Enter one of the URLs above
5. Click **Send**
6. Check the response status and body

---

## Troubleshooting

### ✅ FIXED: Path Issue
- **404 Not Found (API Gateway):** This was caused by API Gateway HTTP API v2 including the stage name (`/dev`) in the path.
- **Solution:** Added route handler for `/dev/health` in addition to `/health`
- **Action Required:** Run `terraform apply` to deploy the fix

- **403 Forbidden (CloudFront):** CloudFront is blocking the request. This is likely a CloudFront configuration issue separate from the Lambda.

### Debugging Steps:
1. **Check Lambda Logs:**
   ```bash
   aws logs tail /aws/lambda/redflagchats-dev-api --since 5m
   ```

2. **Check API Gateway Logs:**
   ```bash
   aws logs tail /aws/apigateway/redflagchats-dev-api --since 5m
   ```

3. **Test Lambda Directly:**
   - Use AWS Console to test the Lambda function
   - Or use AWS CLI with proper event structure

4. **Verify Deployment:**
   - Ensure `terraform apply` completed successfully
   - Check that Lambda function code was updated
   - Wait 1-2 minutes after deployment for changes to propagate

- **500 Error:** Lambda function may still be initializing or has an error. Check CloudWatch logs.
- **Timeout:** Lambda cold start may take a few seconds on first request.

