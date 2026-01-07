# Combined outputs file for easy reference

output "aws_region" {
  description = "AWS region"
  value       = var.aws_region
}

output "environment" {
  description = "Environment"
  value       = var.environment
}

# S3 Outputs
output "s3_bucket_id" {
  description = "S3 bucket ID"
  value       = aws_s3_bucket.images.id
}

output "s3_bucket_arn" {
  description = "S3 bucket ARN"
  value       = aws_s3_bucket.images.arn
}

# DynamoDB Outputs
output "dynamodb_table_name" {
  description = "DynamoDB table name"
  value       = aws_dynamodb_table.jobs.name
}

output "dynamodb_table_arn" {
  description = "DynamoDB table ARN"
  value       = aws_dynamodb_table.jobs.arn
}

# CloudFront Outputs
output "cloudfront_api_url" {
  description = "CloudFront URL for API (use this as your API endpoint)"
  value       = "https://${aws_cloudfront_distribution.api.domain_name}"
}

output "cloudfront_images_url" {
  description = "CloudFront URL for images"
  value       = "https://${aws_cloudfront_distribution.images.domain_name}"
}

# IAM Outputs
output "iam_role_arn" {
  description = "IAM role ARN for API access"
  value       = aws_iam_role.api_role.arn
}

output "iam_role_name" {
  description = "IAM role name for API access"
  value       = aws_iam_role.api_role.name
}

# Lambda Outputs
output "lambda_function_name" {
  description = "Name of the Lambda function"
  value       = aws_lambda_function.api.function_name
}

output "lambda_function_arn" {
  description = "ARN of the Lambda function"
  value       = aws_lambda_function.api.arn
}

output "lambda_function_url" {
  description = "Lambda Function URL (alternative to API Gateway)"
  value       = aws_lambda_function_url.api.function_url
}

output "lambda_cloudwatch_log_group" {
  description = "CloudWatch Log Group name for Lambda logs"
  value       = aws_cloudwatch_log_group.lambda_api.name
}

# API Gateway Outputs
output "api_gateway_id" {
  description = "API Gateway ID"
  value       = aws_apigatewayv2_api.api.id
}

output "api_gateway_endpoint" {
  description = "API Gateway endpoint URL"
  value       = aws_apigatewayv2_stage.api.invoke_url
}

output "api_gateway_execution_arn" {
  description = "API Gateway execution ARN"
  value       = aws_apigatewayv2_api.api.execution_arn
}

# CloudFront Outputs (additional)
output "cloudfront_api_domain" {
  description = "CloudFront domain name for API"
  value       = aws_cloudfront_distribution.api.domain_name
}

output "cloudfront_api_distribution_id" {
  description = "CloudFront distribution ID for API"
  value       = aws_cloudfront_distribution.api.id
}

output "cloudfront_images_domain" {
  description = "CloudFront domain name for images"
  value       = aws_cloudfront_distribution.images.domain_name
}

output "cloudfront_images_distribution_id" {
  description = "CloudFront distribution ID for images"
  value       = aws_cloudfront_distribution.images.id
}

# Summary Outputs
output "summary" {
  description = "Summary of all created resources"
  value = {
    s3_bucket_name           = aws_s3_bucket.images.id
    dynamodb_table_name      = aws_dynamodb_table.jobs.name
    api_gateway_endpoint     = aws_apigatewayv2_stage.api.invoke_url
    cloudfront_api_url       = "https://${aws_cloudfront_distribution.api.domain_name}"
    cloudfront_images_url    = "https://${aws_cloudfront_distribution.images.domain_name}"
    lambda_function_name     = aws_lambda_function.api.function_name
  }
}

