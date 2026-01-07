# DynamoDB Table for storing jobs
resource "aws_dynamodb_table" "jobs" {
  name           = "${var.project_name}-${var.environment}-jobs"
  billing_mode   = "PAY_PER_REQUEST" # On-demand pricing
  hash_key       = "job_id"
  range_key      = "user_id"

  attribute {
    name = "job_id"
    type = "S"
  }

  attribute {
    name = "user_id"
    type = "S"
  }

  # Global Secondary Index for querying by user_id
  global_secondary_index {
    name            = "user_id-index"
    hash_key        = "user_id"
    projection_type = "ALL"
  }

  # Global Secondary Index for querying by status
  global_secondary_index {
    name            = "status-index"
    hash_key        = "status"
    projection_type = "ALL"
  }

  # Add status attribute for GSI
  attribute {
    name = "status"
    type = "S"
  }

  # Point-in-time recovery for data protection
  point_in_time_recovery {
    enabled = true
  }

  # Server-side encryption
  server_side_encryption {
    enabled = true
  }

  tags = {
    Name        = "${var.project_name}-${var.environment}-jobs"
    Description = "Stores job records for red flag analysis"
  }
}


