# Outputs — values other services need to connect to this pipeline.
# After `terraform apply`, these are printed and stored in state.
# Other Terraform configs or scripts can reference them.

output "firehose_stream_name" {
  description = "Firehose delivery stream name (used by Django producer)"
  value       = aws_kinesis_firehose_delivery_stream.incident_events.name
}

output "s3_bucket_name" {
  description = "S3 bucket storing incident events"
  value       = aws_s3_bucket.incident_events.id
}

output "glue_database" {
  description = "Glue database name (used in Athena queries)"
  value       = aws_glue_catalog_database.ims.name
}

output "athena_workgroup" {
  description = "Athena workgroup name"
  value       = aws_athena_workgroup.ims.name
}

output "athena_results_bucket" {
  description = "S3 bucket for Athena query results"
  value       = aws_s3_bucket.athena_results.id
}
