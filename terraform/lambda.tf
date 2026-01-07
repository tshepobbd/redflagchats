# S3 bucket for Lambda deployment packages
resource "aws_s3_bucket" "lambda_deployments" {
  bucket = "${var.project_name}-${var.environment}-lambda-deployments"

  tags = {
    Name        = "${var.project_name}-${var.environment}-lambda-deployments"
    Description = "S3 bucket for Lambda deployment packages"
  }
}

resource "aws_s3_bucket_versioning" "lambda_deployments" {
  bucket = aws_s3_bucket.lambda_deployments.id
  versioning_configuration {
    status = "Enabled"
  }
}

# Upload Lambda package to S3
resource "aws_s3_object" "lambda_package" {
  bucket = aws_s3_bucket.lambda_deployments.id
  key    = "lambda-deployment-${data.archive_file.lambda_zip.output_base64sha256}.zip"
  source = data.archive_file.lambda_zip.output_path
  etag   = data.archive_file.lambda_zip.output_md5

  depends_on = [data.archive_file.lambda_zip]
}

# CloudWatch Log Group for Lambda (must be created before Lambda)
resource "aws_cloudwatch_log_group" "lambda_api" {
  name              = "/aws/lambda/${var.project_name}-${var.environment}-api"
  retention_in_days = 14

  tags = {
    Name = "${var.project_name}-${var.environment}-lambda-logs"
  }
}

# Lambda function for the backend API
resource "aws_lambda_function" "api" {
  s3_bucket        = aws_s3_bucket.lambda_deployments.id
  s3_key           = aws_s3_object.lambda_package.key
  function_name    = "${var.project_name}-${var.environment}-api"
  role             = aws_iam_role.api_role.arn
  handler          = "handler.handler"
  source_code_hash = data.archive_file.lambda_zip.output_base64sha256
  runtime          = "nodejs20.x"
  timeout          = 30
  memory_size      = 512

  # Attach Lambda Layer for node_modules
  layers = [aws_lambda_layer_version.node_modules.arn]

  # Ensure CloudWatch log group exists before Lambda
  depends_on = [aws_cloudwatch_log_group.lambda_api]

  environment {
    variables = {
      NODE_ENV                    = var.environment
      FIREBASE_PROJECT_ID         = var.firebase_project_id
      FIREBASE_CLIENT_EMAIL      = var.firebase_client_email
      FIREBASE_PRIVATE_KEY       = var.firebase_private_key
      OPENAI_API_KEY             = var.openai_api_key
      DODO_PAYMENTS_WEBHOOK_KEY  = var.dodo_payments_webhook_key
      DODO_PAYMENTS_BEARER_TOKEN = var.dodo_payments_bearer_token
      DODO_PAYMENTS_ENVIRONMENT  = var.dodo_payments_environment
      S3_BUCKET_NAME             = aws_s3_bucket.images.id
      DYNAMODB_TABLE_NAME        = aws_dynamodb_table.jobs.name
    }
  }

  tags = {
    Name = "${var.project_name}-${var.environment}-api"
  }
}

# Install dependencies before packaging
resource "null_resource" "install_dependencies" {
  triggers = {
    package_json = filemd5("${path.module}/../backend/package.json")
  }

  provisioner "local-exec" {
    command = "cd ${path.module}/../backend && npm install --production"
  }
}

# Create Lambda Layer directory structure
resource "null_resource" "prepare_layer" {
  triggers = {
    package_json = filemd5("${path.module}/../backend/package.json")
  }

  provisioner "local-exec" {
    interpreter = ["PowerShell", "-Command"]
    command     = <<-EOT
      $ErrorActionPreference = "Stop"
      $layerPath = "${replace(path.module, "\\", "/")}/layer/nodejs"
      $nodeModulesPath = "${replace(path.module, "\\", "/")}/../backend/node_modules"
      
      # Create directory structure
      New-Item -ItemType Directory -Force -Path $layerPath | Out-Null
      
      # Copy node_modules if it exists
      if (Test-Path $nodeModulesPath) {
        Copy-Item -Path $nodeModulesPath -Destination $layerPath -Recurse -Force
      }
    EOT
  }

  depends_on = [null_resource.install_dependencies]
}

# Create ZIP file for Lambda Layer (node_modules)
data "archive_file" "lambda_layer_zip" {
  type        = "zip"
  output_path = "${path.module}/lambda-layer.zip"
  source_dir  = "${path.module}/layer"

  excludes = [
    "nodejs/node_modules/.cache",
    "**/*.md",
    "**/*.txt",
    "**/*.log",
    "**/*.map",
    "**/*.ts",
    "**/*.d.ts",
    "**/*.test.js",
    "**/*.spec.js",
    "**/test/**",
    "**/tests/**",
    "**/__tests__/**",
    "**/spec/**",
    "**/specs/**",
    "**/example/**",
    "**/examples/**",
    "**/doc/**",
    "**/docs/**",
    "**/documentation/**",
    "**/readme*",
    "**/README*",
    "**/changelog*",
    "**/CHANGELOG*",
    # Only exclude actual license files, not files with "license" in the name
    "**/LICENSE",
    "**/LICENSE.txt",
    "**/LICENSE.md",
    "**/license.txt",
    "**/license.md",
    "**/LICENCE",
    "**/LICENCE.txt",
    "**/LICENCE.md",
    "**/licence.txt",
    "**/licence.md",
    "**/*.test.*",
    "**/*.spec.*"
  ]

  depends_on = [null_resource.prepare_layer]
}

# Upload Lambda Layer package to S3
resource "aws_s3_object" "lambda_layer_package" {
  bucket = aws_s3_bucket.lambda_deployments.id
  key    = "lambda-layer-${data.archive_file.lambda_layer_zip.output_base64sha256}.zip"
  source = data.archive_file.lambda_layer_zip.output_path
  etag   = data.archive_file.lambda_layer_zip.output_md5

  depends_on = [data.archive_file.lambda_layer_zip]
}

# Create Lambda Layer for node_modules
resource "aws_lambda_layer_version" "node_modules" {
  layer_name          = "${var.project_name}-${var.environment}-node-modules"
  s3_bucket           = aws_s3_bucket.lambda_deployments.id
  s3_key              = aws_s3_object.lambda_layer_package.key
  compatible_runtimes = ["nodejs20.x"]
  source_code_hash    = data.archive_file.lambda_layer_zip.output_base64sha256

  description = "Node.js dependencies layer for RedFlagChats API"
}

# Create a ZIP file for Lambda deployment (code only, no node_modules)
data "archive_file" "lambda_zip" {
  type        = "zip"
  output_path = "${path.module}/lambda-deployment.zip"
  source_dir  = "${path.module}/../backend"
  
  excludes = [
    "node_modules/**",  # Exclude entire node_modules directory
    ".git",
    "*.md",
    "reference.txt",
    ".env",
    "*.log",
    "package-lock.json"
  ]
  
  depends_on = [null_resource.install_dependencies]
}

# Lambda function URL (alternative to API Gateway, simpler for testing)
resource "aws_lambda_function_url" "api" {
  function_name      = aws_lambda_function.api.function_name
  authorization_type  = "NONE" # Change to "AWS_IAM" for production

  cors {
    allow_credentials = true
    allow_origins     = var.allowed_cors_origins
    allow_methods     = ["*"]
    allow_headers     = ["*"]
    expose_headers    = ["*"]
    max_age           = 86400
  }
}



