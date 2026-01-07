# RedFlagChats Infrastructure

Terraform configuration for AWS infrastructure including S3, DynamoDB, Lambda, API Gateway, and CloudFront.

## Resources Created

- **S3 Bucket**: Stores uploaded images with versioning and lifecycle policies
- **DynamoDB Table**: Stores job records with indexes for user_id and status
- **Lambda Function**: Backend API serverless function
- **API Gateway**: HTTP API Gateway connected to Lambda
- **CloudFront Distributions**: 
  - API distribution (for backend API via API Gateway)
  - Images distribution (for serving images via CDN)
- **IAM Role**: For Lambda to access S3, DynamoDB, and CloudWatch Logs

## Prerequisites

1. AWS CLI configured with credentials
2. Terraform installed (>= 1.0)
3. Node.js installed (for building Lambda package)
4. Appropriate AWS permissions
5. Backend dependencies installed (`npm install` in backend directory)

## Usage

1. **Initialize Terraform**:
   ```bash
   terraform init
   ```

2. **Review the plan**:
   ```bash
   terraform plan
   ```

3. **Apply the configuration**:
   ```bash
   terraform apply
   ```

4. **View outputs**:
   ```bash
   terraform output
   ```

## Configuration

Edit `variables.tf` or create `terraform.tfvars` to customize:

```hcl
aws_region = "us-east-1"
environment = "dev"
project_name = "redflagchats"
```

## Important Notes

1. **Lambda Deployment**: 
   - Terraform will automatically install dependencies and package your backend code
   - Make sure `handler.js` exists in the backend directory (it's created automatically)
   - The Lambda function uses `serverless-http` to wrap your Express.js app

2. **Environment Variables**: 
   - Sensitive values (Firebase keys, API keys) should be set via `terraform.tfvars` or environment variables
   - Never commit `terraform.tfvars` with real credentials to git

3. **CORS Origins**: Update `allowed_cors_origins` in `terraform.tfvars` with your actual domains

4. **DynamoDB Schema**: The table uses:
   - Primary key: `job_id` (String) - hash key
   - Sort key: `user_id` (String) - range key
   - GSI: `user_id-index` (query all jobs for a user)
   - GSI: `status-index` (query jobs by status)

5. **S3 Lifecycle**: Images are automatically deleted after 90 days

6. **API Endpoints**: After deployment, use the CloudFront URL as your API endpoint (not the API Gateway URL directly)

## Outputs

After applying, you'll get:
- S3 bucket name and ARN
- DynamoDB table name and ARN
- Lambda function name and ARN
- API Gateway endpoint URL
- CloudFront distribution URLs (use CloudFront URL as your API endpoint)
- IAM role ARN for API access

## Quick Start

1. **Install backend dependencies**:
   ```bash
   cd backend
   npm install
   cd ../terraform
   ```

2. **Create terraform.tfvars** (optional, defaults will be used if not created):
   ```bash
   cp terraform.tfvars.example terraform.tfvars
   # Edit terraform.tfvars with your values
   ```

3. **Initialize and apply**:
   ```bash
   terraform init
   terraform plan
   terraform apply
   ```

4. **Update your frontend** with the CloudFront API URL from outputs

