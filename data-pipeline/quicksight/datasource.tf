# ============================================================
# QuickSight resources
# ============================================================
# QuickSight connects to Athena to visualize incident analytics.
#
# Architecture: QuickSight → Athena → Glue Catalog → S3 (Parquet)
#
# QuickSight has three layers:
#   1. Data Source — connection to Athena
#   2. Data Set — a specific query/table with transformations
#   3. Analysis/Dashboard — the visualizations
#
# NOTE: QuickSight must be manually enabled in your AWS account first.
# This Terraform config assumes QuickSight Enterprise is active.

variable "quicksight_user_arn" {
  description = "ARN of the QuickSight user who will own these resources"
  type        = string
  default     = ""
}

data "aws_caller_identity" "current" {}

# ============================================================
# Data Source — Athena connection
# ============================================================

resource "aws_quicksight_data_source" "athena" {
  count = var.quicksight_user_arn != "" ? 1 : 0

  data_source_id = "${local.prefix}-athena"
  name           = "IMS Incident Events (${var.environment})"
  type           = "ATHENA"

  parameters {
    athena {
      work_group = aws_athena_workgroup.ims.name
    }
  }

  permission {
    principal = var.quicksight_user_arn
    actions = [
      "quicksight:DescribeDataSource",
      "quicksight:DescribeDataSourcePermissions",
      "quicksight:PassDataSource",
      "quicksight:UpdateDataSource",
      "quicksight:DeleteDataSource",
      "quicksight:UpdateDataSourcePermissions",
    ]
  }
}

# ============================================================
# Data Sets — pre-built queries for common dashboards
# ============================================================
# Each data set is a saved Athena query that QuickSight can visualize.
# Think of these as "materialized views" for dashboards.

resource "aws_quicksight_data_set" "mttr_by_service" {
  count = var.quicksight_user_arn != "" ? 1 : 0

  data_set_id = "${local.prefix}-mttr-by-service"
  name        = "MTTR by Service"
  import_mode = "DIRECT_QUERY"

  physical_table_map {
    physical_table_map_id = "mttr"
    custom_sql {
      data_source_arn = aws_quicksight_data_source.athena[0].arn
      name            = "MTTR by Service"
      sql_query       = <<-SQL
        SELECT
          service,
          date_trunc('week', created_at) AS week,
          COUNT(*) AS incident_count,
          AVG(mttr_seconds) / 60.0 AS avg_mttr_minutes,
          APPROX_PERCENTILE(mttr_seconds / 60.0, 0.95) AS p95_mttr_minutes
        FROM ${aws_glue_catalog_database.ims.name}.incident_events
        WHERE event_type = 'resolved' AND mttr_seconds IS NOT NULL
        GROUP BY service, date_trunc('week', created_at)
      SQL

      columns {
        name = "service"
        type = "STRING"
      }
      columns {
        name = "week"
        type = "DATETIME"
      }
      columns {
        name = "incident_count"
        type = "INTEGER"
      }
      columns {
        name = "avg_mttr_minutes"
        type = "DECIMAL"
      }
      columns {
        name = "p95_mttr_minutes"
        type = "DECIMAL"
      }
    }
  }

  permission {
    principal = var.quicksight_user_arn
    actions = [
      "quicksight:DescribeDataSet",
      "quicksight:DescribeDataSetPermissions",
      "quicksight:PassDataSet",
      "quicksight:DescribeIngestion",
      "quicksight:ListIngestions",
    ]
  }
}
