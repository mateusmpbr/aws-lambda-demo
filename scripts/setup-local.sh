#!/usr/bin/env bash
set -euo pipefail

ENDPOINT="http://localhost:4566"
REGION="us-east-1"
ACCOUNT_ID="000000000000"

echo "==> Waiting for LocalStack to be ready..."
until curl -sf "${ENDPOINT}/_localstack/health" | grep -q '"dynamodb"'; do
  echo "    LocalStack not ready yet, retrying in 2s..."
  sleep 2
done
echo "==> LocalStack is ready"

# ── DynamoDB ──────────────────────────────────────────────────────────────────
echo ""
echo "==> Creating DynamoDB table: Items"
aws dynamodb create-table \
  --endpoint-url "${ENDPOINT}" \
  --region "${REGION}" \
  --table-name Items \
  --attribute-definitions AttributeName=id,AttributeType=S \
  --key-schema AttributeName=id,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST \
  --no-cli-pager 2>/dev/null && echo "    Items table created" || echo "    Items table may already exist, skipping"

# ── S3 ────────────────────────────────────────────────────────────────────────
echo ""
echo "==> Creating S3 bucket: demo-bucket"
aws s3api create-bucket \
  --endpoint-url "${ENDPOINT}" \
  --region "${REGION}" \
  --bucket demo-bucket \
  --no-cli-pager 2>/dev/null && echo "    demo-bucket created" || echo "    demo-bucket may already exist, skipping"

# ── SQS ───────────────────────────────────────────────────────────────────────
echo ""
echo "==> Creating SQS queue: demo-queue"
QUEUE_URL=$(aws sqs create-queue \
  --endpoint-url "${ENDPOINT}" \
  --region "${REGION}" \
  --queue-name demo-queue \
  --output text \
  --query QueueUrl \
  --no-cli-pager)
echo "    Queue URL: ${QUEUE_URL}"

QUEUE_ARN="arn:aws:sqs:${REGION}:${ACCOUNT_ID}:demo-queue"

# ── SNS ───────────────────────────────────────────────────────────────────────
echo ""
echo "==> Creating SNS topic: demo-topic"
TOPIC_ARN=$(aws sns create-topic \
  --endpoint-url "${ENDPOINT}" \
  --region "${REGION}" \
  --name demo-topic \
  --output text \
  --query TopicArn \
  --no-cli-pager)
echo "    Topic ARN: ${TOPIC_ARN}"

# ── SSM ───────────────────────────────────────────────────────────────────────
echo ""
echo "==> Putting SSM parameter: /demo/config"
aws ssm put-parameter \
  --endpoint-url "${ENDPOINT}" \
  --region "${REGION}" \
  --name "/demo/config" \
  --value '{"featureFlag":true,"version":"local"}' \
  --type String \
  --overwrite \
  --no-cli-pager
echo "    SSM parameter /demo/config created"

# ── Post-deploy wiring instructions ──────────────────────────────────────────
echo ""
echo "==> S3 → Lambda notification (run after deploying Lambda to LocalStack):"
echo "    aws s3api put-bucket-notification-configuration \\"
echo "      --endpoint-url ${ENDPOINT} --bucket demo-bucket \\"
echo "      --notification-configuration '{\"LambdaFunctionConfigurations\":[{\"LambdaFunctionArn\":\"arn:aws:lambda:${REGION}:${ACCOUNT_ID}:function:aws-lambda-demo-local-s3Consumer\",\"Events\":[\"s3:ObjectCreated:*\"]}]}'"

echo ""
echo "==> SQS → Lambda event source mapping (run after deploying Lambda to LocalStack):"
echo "    aws lambda create-event-source-mapping \\"
echo "      --endpoint-url ${ENDPOINT} \\"
echo "      --function-name aws-lambda-demo-local-sqsConsumer \\"
echo "      --event-source-arn ${QUEUE_ARN} \\"
echo "      --batch-size 10"

echo ""
echo "==> Local resource setup complete!"
echo ""
echo "    Export these env vars before running functions locally:"
echo "    export IS_LOCAL=true"
echo "    export SQS_QUEUE_URL=${QUEUE_URL}"
echo "    export SNS_TOPIC_ARN=${TOPIC_ARN}"
