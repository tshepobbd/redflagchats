# S3 Bucket for storing images
resource "aws_s3_bucket" "images" {
  bucket = "${var.project_name}-${var.environment}-${var.s3_bucket_name}"

  tags = {
    Name        = "${var.project_name}-${var.environment}-images"
    Description = "Storage for chat images uploaded by users"
  }
}

# Enable versioning for the bucket
resource "aws_s3_bucket_versioning" "images" {
  bucket = aws_s3_bucket.images.id

  versioning_configuration {
    status = "Enabled"
  }
}

# Enable server-side encryption
resource "aws_s3_bucket_server_side_encryption_configuration" "images" {
  bucket = aws_s3_bucket.images.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# Block public access (images should be private)
resource "aws_s3_bucket_public_access_block" "images" {
  bucket = aws_s3_bucket.images.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# CORS configuration for the bucket
resource "aws_s3_bucket_cors_configuration" "images" {
  bucket = aws_s3_bucket.images.id

  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["GET", "PUT", "POST", "DELETE", "HEAD"]
    allowed_origins = var.allowed_cors_origins
    expose_headers  = ["ETag"]
    max_age_seconds = 3000
  }
}

# Lifecycle policy to manage old files
resource "aws_s3_bucket_lifecycle_configuration" "images" {
  bucket = aws_s3_bucket.images.id

  rule {
    id     = "delete_old_images"
    status = "Enabled"

    filter {}

    expiration {
      days = 90 # Delete images older than 90 days
    }

    noncurrent_version_expiration {
      noncurrent_days = 30 # Delete old versions after 30 days
    }
  }
}


