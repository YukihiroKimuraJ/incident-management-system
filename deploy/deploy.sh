#!/usr/bin/env bash
# ============================================================
# Deployment script for IMS
# ============================================================
# Usage:
#   ./deploy.sh                    # Deploy all services
#   ./deploy.sh django-api         # Deploy one service
#   ./deploy.sh django-api frontend  # Deploy multiple services
#
# Prerequisites:
#   - AWS CLI configured with appropriate credentials
#   - Docker running
#   - ecspresso installed
#   - Terraform infrastructure already applied

set -euo pipefail

# Configuration
AWS_REGION="ap-northeast-1"
AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
ECR_BASE="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
PROJECT="ims-dev"

# Service → Dockerfile mapping
declare -A DOCKERFILES=(
  ["django-api"]="Dockerfile.django"
  ["frontend"]="Dockerfile.frontend"
  ["webhook-gateway"]="Dockerfile.webhook-gateway"
  ["notification-service"]="Dockerfile.notification-service"
)

# All services if none specified
SERVICES=("${@:-django-api frontend webhook-gateway notification-service}")

echo "============================================"
echo "Deploying IMS services: ${SERVICES[*]}"
echo "Region: ${AWS_REGION}"
echo "Account: ${AWS_ACCOUNT_ID}"
echo "============================================"

# Step 1: Authenticate Docker with ECR
echo "[1/4] Authenticating with ECR..."
aws ecr get-login-password --region "${AWS_REGION}" | \
  docker login --username AWS --password-stdin "${ECR_BASE}"

# Step 2: Build and push images
echo "[2/4] Building and pushing images..."
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(dirname "${SCRIPT_DIR}")"

for service in "${SERVICES[@]}"; do
  echo "  Building ${service}..."
  IMAGE="${ECR_BASE}/${PROJECT}/${service}:latest"
  DOCKERFILE="${DOCKERFILES[$service]}"

  docker build \
    -f "${PROJECT_ROOT}/${DOCKERFILE}" \
    -t "${IMAGE}" \
    "${PROJECT_ROOT}"

  echo "  Pushing ${service}..."
  docker push "${IMAGE}"
done

# Step 3: Run database migrations (Django only)
if [[ " ${SERVICES[*]} " =~ " django-api " ]]; then
  echo "[3/4] Running Django migrations..."
  cd "${SCRIPT_DIR}/django-api"

  # ecspresso run = one-off task (like `docker run`)
  # Different from deploy: run executes once and exits.
  # Perfect for migrations, seeds, management commands.
  ecspresso run \
    --overrides '{"containerOverrides":[{"name":"django-api","command":["python","manage.py","migrate","--noinput"]}]}' \
    --wait-until=stopped
else
  echo "[3/4] Skipping migrations (django-api not in deploy list)"
fi

# Step 4: Deploy services with ecspresso
echo "[4/4] Deploying services..."
for service in "${SERVICES[@]}"; do
  echo "  Deploying ${service}..."
  cd "${SCRIPT_DIR}/${service}"

  # ecspresso deploy:
  #   1. Registers a new task definition (with the new image)
  #   2. Updates the ECS service to use the new task definition
  #   3. Waits for the rolling update to complete
  #   4. Rolls back automatically if health checks fail
  ecspresso deploy --rollback-events DEPLOYMENT_FAILURE

  echo "  ✓ ${service} deployed"
done

echo ""
echo "============================================"
echo "Deployment complete!"
echo "ALB URL: http://$(aws elbv2 describe-load-balancers \
  --names ${PROJECT}-alb \
  --query 'LoadBalancers[0].DNSName' \
  --output text 2>/dev/null || echo 'unknown')"
echo "============================================"
