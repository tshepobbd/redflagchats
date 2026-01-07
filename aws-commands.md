# AWS CLI Commands for RedFlagChats

## CloudWatch Logs

### View Lambda Logs (Most Recent)
```bash
aws logs tail /aws/lambda/redflagchats-dev-api --follow
```

### View Lambda Logs (Last 1 Hour)
```bash
aws logs tail /aws/lambda/redflagchats-dev-api --since 1h
```

### View Lambda Logs (Last 10 Minutes)
```bash
aws logs tail /aws/lambda/redflagchats-dev-api --since 10m
```

### View Lambda Logs with Timestamps
```bash
aws logs tail /aws/lambda/redflagchats-dev-api --follow --format short
```

### View Last 50 Log Entries
```bash
aws logs tail /aws/lambda/redflagchats-dev-api --since 1h --format short | tail -50
```

### Filter Logs by Error
```bash
aws logs filter-log-events \
  --log-group-name /aws/lambda/redflagchats-dev-api \
  --filter-pattern "ERROR" \
  --start-time $(date -u -d '1 hour ago' +%s)000
```

### Filter Logs by Specific Text
```bash
aws logs filter-log-events \
  --log-group-name /aws/lambda/redflagchats-dev-api \
  --filter-pattern "JOB" \
  --start-time $(date -u -d '1 hour ago' +%s)000
```

## Lambda Function

### Get Lambda Function Details
```bash
aws lambda get-function --function-name redflagchats-dev-api
```

### Invoke Lambda Function (Test)
```bash
aws lambda invoke \
  --function-name redflagchats-dev-api \
  --payload '{"httpMethod":"GET","path":"/api/jobs"}' \
  response.json && cat response.json
```

### List Lambda Functions
```bash
aws lambda list-functions --query "Functions[?contains(FunctionName, 'redflagchats')]"
```

### Get Lambda Function Configuration
```bash
aws lambda get-function-configuration --function-name redflagchats-dev-api
```

### View Lambda Function Environment Variables
```bash
aws lambda get-function-configuration \
  --function-name redflagchats-dev-api \
  --query 'Environment.Variables' \
  --output table
```

## API Gateway

### Get API Gateway Details
```bash
aws apigatewayv2 get-api --api-id $(terraform output -raw api_gateway_id)
```

### Get API Gateway Stage Details
```bash
aws apigatewayv2 get-stage \
  --api-id $(terraform output -raw api_gateway_id) \
  --stage-name dev
```

### View API Gateway Logs
```bash
aws logs tail /aws/apigateway/redflagchats-dev-api --follow
```

## S3

### List S3 Buckets
```bash
aws s3 ls | grep redflagchats
```

### List Images in S3 Bucket
```bash
aws s3 ls s3://redflagchats-dev-images/images/ --recursive
```

### Count Objects in S3 Bucket
```bash
aws s3 ls s3://redflagchats-dev-images/ --recursive | wc -l
```

### Get S3 Bucket Size
```bash
aws s3api list-objects-v2 \
  --bucket redflagchats-dev-images \
  --query 'sum(Contents[].Size)' \
  --output text | numfmt --to=iec
```

## DynamoDB

### Scan DynamoDB Table (View All Jobs)
```bash
aws dynamodb scan \
  --table-name redflagchats-dev-jobs \
  --limit 10
```

### Query DynamoDB by User ID
```bash
aws dynamodb query \
  --table-name redflagchats-dev-jobs \
  --index-name user_id-index \
  --key-condition-expression "user_id = :uid" \
  --expression-attribute-values '{":uid":{"S":"YOUR_USER_ID_HERE"}}'
```

### Get Table Item Count
```bash
aws dynamodb describe-table \
  --table-name redflagchats-dev-jobs \
  --query 'Table.ItemCount'
```

## CloudFront

### Get CloudFront Distribution Details
```bash
aws cloudfront get-distribution \
  --id $(terraform output -raw cloudfront_api_distribution_id)
```

### Invalidate CloudFront Cache
```bash
aws cloudfront create-invalidation \
  --distribution-id $(terraform output -raw cloudfront_api_distribution_id) \
  --paths "/*"
```

## Quick Monitoring Commands

### Watch Lambda Logs in Real-Time
```bash
watch -n 5 'aws logs tail /aws/lambda/redflagchats-dev-api --since 5m --format short | tail -20'
```

### Check Lambda Function Status
```bash
aws lambda get-function-configuration \
  --function-name redflagchats-dev-api \
  --query '[FunctionName,State,LastUpdateStatus,Runtime,MemorySize,Timeout]' \
  --output table
```

### Get Recent Lambda Invocations
```bash
aws cloudwatch get-metric-statistics \
  --namespace AWS/Lambda \
  --metric-name Invocations \
  --dimensions Name=FunctionName,Value=redflagchats-dev-api \
  --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 300 \
  --statistics Sum \
  --output table
```

### Get Lambda Error Rate
```bash
aws cloudwatch get-metric-statistics \
  --namespace AWS/Lambda \
  --metric-name Errors \
  --dimensions Name=FunctionName,Value=redflagchats-dev-api \
  --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 300 \
  --statistics Sum \
  --output table
```

### Get Lambda Duration
```bash
aws cloudwatch get-metric-statistics \
  --namespace AWS/Lambda \
  --metric-name Duration \
  --dimensions Name=FunctionName,Value=redflagchats-dev-api \
  --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 300 \
  --statistics Average,Maximum \
  --output table
```

## Terraform Integration

### Get Outputs (Use in Commands Above)
```bash
# Get Lambda function name
terraform output lambda_function_name

# Get CloudWatch log group name
terraform output lambda_cloudwatch_log_group

# Get API Gateway ID
terraform output api_gateway_id

# Get CloudFront distribution ID
terraform output cloudfront_api_distribution_id

# Get S3 bucket name
terraform output s3_bucket_id

# Get DynamoDB table name
terraform output dynamodb_table_name
```

## PowerShell Commands (Windows)

### View Lambda Logs (PowerShell)
```powershell
aws logs tail /aws/lambda/redflagchats-dev-api --follow
```

### View Lambda Logs (Last Hour) - PowerShell
```powershell
$startTime = (Get-Date).AddHours(-1).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ss")
aws logs tail /aws/lambda/redflagchats-dev-api --since $startTime
```

### Filter Logs by Error - PowerShell
```powershell
$startTime = [DateTimeOffset]::UtcNow.AddHours(-1).ToUnixTimeMilliseconds()
aws logs filter-log-events `
  --log-group-name /aws/lambda/redflagchats-dev-api `
  --filter-pattern "ERROR" `
  --start-time $startTime
```

## Most Useful Commands for Debugging

### 1. Watch Lambda Logs in Real-Time
```bash
aws logs tail /aws/lambda/redflagchats-dev-api --follow
```

### 2. Check Recent Errors
```bash
aws logs filter-log-events \
  --log-group-name /aws/lambda/redflagchats-dev-api \
  --filter-pattern "ERROR" \
  --start-time $(date -u -d '1 hour ago' +%s)000 \
  --format short
```

### 3. View Last 100 Lines
```bash
aws logs tail /aws/lambda/redflagchats-dev-api --since 1h --format short | tail -100
```

### 4. Check Lambda Function Status
```bash
aws lambda get-function-configuration \
  --function-name redflagchats-dev-api \
  --query '[FunctionName,State,LastUpdateStatus,LastModified]' \
  --output table
```

