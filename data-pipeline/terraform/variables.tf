# Variables make the Terraform config reusable across environments.
# Override these with terraform.tfvars or -var flags:
#   terraform apply -var="environment=prod"

variable "environment" {
  description = "Deployment environment (dev, staging, prod)"
  type        = string
  default     = "dev"
}

variable "project_name" {
  description = "Project name used for resource naming"
  type        = string
  default     = "ims"
}

variable "aws_region" {
  description = "AWS region for all resources"
  type        = string
  default     = "ap-northeast-1"
}

# Tags applied to all resources — essential for cost tracking
# and identifying who owns what in a shared AWS account.
variable "tags" {
  description = "Common tags for all resources"
  type        = map(string)
  default = {
    Project   = "incident-management-system"
    ManagedBy = "terraform"
  }
}
