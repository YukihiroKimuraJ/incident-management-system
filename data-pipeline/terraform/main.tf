# ============================================================
# Terraform configuration for the IMS data pipeline
# ============================================================
# This creates:
#   1. S3 bucket for storing incident event data
#   2. Kinesis Firehose delivery stream (events → S3)
#   3. Glue database + table (metadata catalog for Athena)
#   4. Athena workgroup (query engine configuration)
#   5. IAM roles and policies
#
# Architecture:
#   Django → Firehose → S3 (Parquet) → Athena (SQL queries) → QuickSight

terraform {
  required_version = ">= 1.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = var.tags
  }
}

locals {
  prefix = "${var.project_name}-${var.environment}"
}

# ============================================================
# S3 Bucket — stores incident event data
# ============================================================
# Events land here as Parquet files, partitioned by date.
# Partitioning means Athena only scans relevant date ranges,
# which reduces cost and query time dramatically.

resource "aws_s3_bucket" "incident_events" {
  bucket = "${local.prefix}-incident-events"

  # prevent accidental deletion of the data bucket
  force_destroy = var.environment == "dev" ? true : false
}

# Enable versioning — protects against accidental overwrites
resource "aws_s3_bucket_versioning" "incident_events" {
  bucket = aws_s3_bucket.incident_events.id
  versioning_configuration {
    status = "Enabled"
  }
}

# Lifecycle rule: move old data to cheaper storage tiers
# This is cost optimization — hot data on Standard, cold data on Glacier
resource "aws_s3_bucket_lifecycle_configuration" "incident_events" {
  bucket = aws_s3_bucket.incident_events.id

  rule {
    id     = "archive-old-events"
    status = "Enabled"

    # Apply to all objects in the bucket
    filter {}

    # After 90 days, move to Infrequent Access (cheaper)
    transition {
      days          = 90
      storage_class = "STANDARD_IA"
    }

    # After 365 days, move to Glacier (very cheap, slow retrieval)
    transition {
      days          = 365
      storage_class = "GLACIER"
    }
  }
}

# Block all public access — incident data is sensitive
resource "aws_s3_bucket_public_access_block" "incident_events" {
  bucket = aws_s3_bucket.incident_events.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Separate bucket for Athena query results
resource "aws_s3_bucket" "athena_results" {
  bucket        = "${local.prefix}-athena-results"
  force_destroy = true
}

# ============================================================
# IAM Role for Firehose
# ============================================================
# Firehose needs permission to write to S3 and use Glue.
# The "assume role" policy says "only Firehose can use this role".

resource "aws_iam_role" "firehose" {
  name = "${local.prefix}-firehose-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action = "sts:AssumeRole"
      Effect = "Allow"
      Principal = {
        Service = "firehose.amazonaws.com"
      }
    }]
  })
}

resource "aws_iam_role_policy" "firehose" {
  name = "${local.prefix}-firehose-policy"
  role = aws_iam_role.firehose.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        # Allow Firehose to write to our S3 bucket
        Effect = "Allow"
        Action = [
          "s3:PutObject",
          "s3:GetBucketLocation",
          "s3:ListBucket"
        ]
        Resource = [
          aws_s3_bucket.incident_events.arn,
          "${aws_s3_bucket.incident_events.arn}/*"
        ]
      },
      {
        # Allow Firehose to use Glue for Parquet conversion
        Effect = "Allow"
        Action = [
          "glue:GetTable",
          "glue:GetTableVersion",
          "glue:GetTableVersions"
        ]
        Resource = ["*"]
      }
    ]
  })
}

# ============================================================
# Glue Database + Table — metadata catalog for Athena
# ============================================================
# Glue Catalog is like a schema registry. It tells Athena:
# - Where the data lives (S3 path)
# - What format it's in (Parquet)
# - What columns exist and their types
#
# Without this, Athena wouldn't know how to read the S3 files.

resource "aws_glue_catalog_database" "ims" {
  name = "${var.project_name}_${var.environment}"
}

resource "aws_glue_catalog_table" "incident_events" {
  name          = "incident_events"
  database_name = aws_glue_catalog_database.ims.name

  table_type = "EXTERNAL_TABLE"

  parameters = {
    "classification" = "parquet"
    "parquet.compression" = "SNAPPY"
  }

  storage_descriptor {
    location      = "s3://${aws_s3_bucket.incident_events.id}/events/"
    input_format  = "org.apache.hadoop.hive.ql.io.parquet.MapredParquetInputFormat"
    output_format = "org.apache.hadoop.hive.ql.io.parquet.MapredParquetOutputFormat"

    ser_de_info {
      serialization_library = "org.apache.hadoop.hive.ql.io.parquet.serde.ParquetHiveSerDe"
    }

    # Column definitions — must match the JSON structure sent from Django
    columns {
      name = "event_id"
      type = "string"
    }
    columns {
      name = "event_type"
      type = "string"
      comment = "created, acknowledged, resolved, escalated"
    }
    columns {
      name = "incident_id"
      type = "int"
    }
    columns {
      name = "title"
      type = "string"
    }
    columns {
      name = "severity"
      type = "int"
    }
    columns {
      name = "status"
      type = "string"
    }
    columns {
      name = "service"
      type = "string"
    }
    columns {
      name = "commander"
      type = "string"
    }
    columns {
      name = "created_at"
      type = "timestamp"
    }
    columns {
      name = "acknowledged_at"
      type = "timestamp"
    }
    columns {
      name = "resolved_at"
      type = "timestamp"
    }
    columns {
      name = "mttr_seconds"
      type = "int"
    }
    columns {
      name = "event_timestamp"
      type = "timestamp"
    }
  }

  # Partition by year/month/day — Athena only scans relevant partitions
  # This is KEY for cost: scanning 1 day vs 1 year of data
  partition_keys {
    name = "year"
    type = "string"
  }
  partition_keys {
    name = "month"
    type = "string"
  }
  partition_keys {
    name = "day"
    type = "string"
  }
}

# ============================================================
# Kinesis Firehose Delivery Stream
# ============================================================
# Firehose buffers incoming records and writes them to S3 in batches.
# It can also convert JSON to Parquet on the fly (using the Glue schema).
#
# Buffer settings control the trade-off:
#   - Larger buffer = fewer S3 files (cheaper) but more latency
#   - Smaller buffer = more files but near-real-time

resource "aws_kinesis_firehose_delivery_stream" "incident_events" {
  name        = "${local.prefix}-incident-events"
  destination = "extended_s3"

  extended_s3_configuration {
    role_arn   = aws_iam_role.firehose.arn
    bucket_arn = aws_s3_bucket.incident_events.arn

    # S3 prefix with Hive-style partitioning
    # This creates paths like: events/year=2026/month=06/day=07/
    prefix              = "events/year=!{timestamp:yyyy}/month=!{timestamp:MM}/day=!{timestamp:dd}/"
    error_output_prefix = "errors/!{firehose:error-output-type}/year=!{timestamp:yyyy}/month=!{timestamp:MM}/"

    # Buffer: flush every 128MB or 300 seconds, whichever comes first
    buffering_size     = 128
    buffering_interval = 300

    # Convert JSON → Parquet using the Glue table schema
    data_format_conversion_configuration {
      input_format_configuration {
        deserializer {
          open_x_json_ser_de {}
        }
      }

      output_format_configuration {
        serializer {
          parquet_ser_de {
            compression = "SNAPPY"
          }
        }
      }

      schema_configuration {
        database_name = aws_glue_catalog_database.ims.name
        table_name    = aws_glue_catalog_table.incident_events.name
        role_arn      = aws_iam_role.firehose.arn
      }
    }
  }
}

# ============================================================
# Athena Workgroup
# ============================================================
# Workgroups control query settings and cost limits.
# The bytes_scanned_cutoff prevents runaway queries from
# accidentally scanning terabytes of data.

resource "aws_athena_workgroup" "ims" {
  name = "${local.prefix}-workgroup"

  configuration {
    result_configuration {
      output_location = "s3://${aws_s3_bucket.athena_results.id}/results/"
    }

    # Cost protection: kill queries that scan more than 1GB
    bytes_scanned_cutoff_per_query = 1073741824

    # Enforce the workgroup settings (users can't override)
    enforce_workgroup_configuration = true
  }
}
