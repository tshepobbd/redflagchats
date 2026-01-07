variable "aws_region" {
  description = "AWS region for resources"
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Environment name (dev, staging, prod)"
  type        = string
  default     = "dev"
}

variable "project_name" {
  description = "Project name"
  type        = string
  default     = "redflagchats"
}

variable "s3_bucket_name" {
  description = "Name for the S3 bucket (will be prefixed with project name)"
  type        = string
  default     = "images"
}

variable "cloudfront_price_class" {
  description = "CloudFront price class"
  type        = string
  default     = "PriceClass_100" # Use only North America and Europe
}

variable "allowed_cors_origins" {
  description = "Allowed CORS origins for S3 bucket"
  type        = list(string)
  default     = ["*"] # Update this with your actual domains
}

variable "api_domain_name" {
  description = "Custom domain name for the API (optional, for CloudFront custom domain)"
  type        = string
  default     = ""
}

# Firebase configuration variables (for Lambda environment)
variable "firebase_project_id" {
  description = "Firebase project ID"
  type        = string
  default     = "redflagchats"
  sensitive   = false
}

variable "firebase_client_email" {
  description = "Firebase service account client email"
  type        = string
  sensitive   = true
}

variable "firebase_private_key" {
  description = "Firebase service account private key"
  type        = string
  sensitive   = true
}

# OpenAI configuration
variable "openai_api_key" {
  description = "OpenAI API key"
  type        = string
  sensitive   = true
}

# DodoPayments configuration
variable "dodo_payments_webhook_key" {
  description = "DodoPayments webhook key"
  type        = string
  sensitive   = true
}

variable "dodo_payments_bearer_token" {
  description = "DodoPayments bearer token"
  type        = string
  sensitive   = true
}

variable "dodo_payments_environment" {
  description = "DodoPayments environment"
  type        = string
  default     = "live_mode"
}

