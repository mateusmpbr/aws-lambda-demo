# aws-lambda-demo

A complete Node.js 20 / TypeScript demo project running on AWS Lambda, covering API Gateway, DynamoDB, S3, SQS, SNS, and SSM Parameter Store. Local simulation is provided by [LocalStack](https://localstack.cloud/) via Docker Compose.

---

## Prerequisites

| Tool | Version | Install |
|---|---|---|
| Node.js | 20.x | [nodejs.org](https://nodejs.org) |
| npm | 10.x+ | bundled with Node |
| Docker | 24.x+ | [docker.com](https://www.docker.com) |
| AWS CLI | 2.x | [docs.aws.amazon.com/cli](https://docs.aws.amazon.com/cli/latest/userguide/install-cliv2.html) |
| Serverless CLI | 4.x | `npm install -g serverless` |

---

## Project structure

```
├── src/
│   ├── handlers/
│   │   ├── api.ts          # GET /items, POST /items, POST /publish (SNS)
│   │   ├── s3Consumer.ts   # triggered by S3 ObjectCreated events
│   │   └── sqsConsumer.ts  # batch SQS consumer with partial failure support
│   ├── services/
│   │   ├── dynamodb.ts     # DynamoDB Document Client wrapper
│   │   ├── s3.ts           # S3 put/get helpers
│   │   ├── sqs.ts          # SQS send helper
│   │   ├── sns.ts          # SNS publish helper
│   │   └── ssm.ts          # SSM Parameter Store with warm-cache pattern
│   └── types/
│       └── index.ts        # shared TypeScript types
├── tests/
│   ├── handlers/           # unit tests for handlers
│   ├── services/           # unit tests for service modules
│   └── integration/        # integration tests against LocalStack
├── scripts/
│   └── setup-local.sh      # creates all AWS resources in LocalStack
├── docker-compose.yml      # LocalStack
└── serverless.yml          # Serverless Framework v4 config
```

---

## Quick start

### 1. Install dependencies

```bash
npm install
```

### 2. Start LocalStack and create resources

```bash
docker compose up -d
bash scripts/setup-local.sh
```

### 3. Export local env vars

```bash
export IS_LOCAL=true
export AWS_ACCESS_KEY_ID=test
export AWS_SECRET_ACCESS_KEY=test
export AWS_DEFAULT_REGION=us-east-1
export SQS_QUEUE_URL=http://localhost:4566/000000000000/demo-queue
export SNS_TOPIC_ARN=arn:aws:sns:us-east-1:000000000000:demo-topic
export DYNAMODB_TABLE=Items
export S3_BUCKET=demo-bucket
export SSM_PARAM_PATH=/demo/config
```

---

## Invoking functions locally

Use `sls invoke local` to run any function with a synthetic event payload.

```bash
# GET /items
sls invoke local -f getItems

# POST /items
sls invoke local -f postItems \
  -d '{"body":"{\"name\":\"my item\"}"}'

# POST /publish (SNS)
sls invoke local -f publishSns \
  -d '{"body":"{\"message\":\"hello world\",\"subject\":\"Test\"}"}'

# S3 consumer (simulated S3 event)
sls invoke local -f s3Consumer \
  -d '{"Records":[{"eventName":"ObjectCreated:Put","s3":{"bucket":{"name":"demo-bucket"},"object":{"key":"test.json","size":42}}}]}'

# SQS consumer (simulated SQS batch)
sls invoke local -f sqsConsumer \
  -d '{"Records":[{"messageId":"msg-1","receiptHandle":"rh-1","body":"{\"action\":\"CREATE\",\"payload\":{}}","eventSource":"aws:sqs","eventSourceARN":"arn:aws:sqs:us-east-1:000000000000:demo-queue","awsRegion":"us-east-1","attributes":{},"messageAttributes":{}}]}'
```

Shorthand npm scripts are also available:

```bash
npm run invoke:getItems
npm run invoke:postItems
npm run invoke:publishSns
```

---

## Running tests

### Unit tests (no AWS required)

```bash
npm test
```

### Unit tests with coverage report

```bash
npm run test:coverage
```

Coverage threshold: **80%** on branches, functions, lines, and statements.

### Integration tests (requires LocalStack)

Ensure LocalStack is running and `setup-local.sh` has been executed before running:

```bash
IS_LOCAL=true npm run test:integration
```

### All tests

```bash
IS_LOCAL=true npm run test:all
```

---

## Type checking and linting

```bash
npm run build        # TypeScript type-check (tsc --noEmit)
npm run lint         # ESLint
npm run format       # Prettier (auto-fix)
npm run format:check # Prettier (check only, no writes)
```

---

## Deploying to AWS

### Prerequisites

Configure AWS credentials:

```bash
aws configure
# or set AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_DEFAULT_REGION
```

### Deploy to dev stage

```bash
sls deploy
```

### Deploy to production

```bash
sls deploy --stage prod
```

### Remove a deployment

```bash
sls remove --stage prod
```

---

## AWS services covered

| Service | Resource | Handler |
|---|---|---|
| API Gateway + Lambda | `GET /items`, `POST /items` | `src/handlers/api.ts` |
| DynamoDB | Table `Items` (PK: `id`) | `src/services/dynamodb.ts` |
| S3 | Bucket `demo-bucket`, `ObjectCreated` trigger | `src/handlers/s3Consumer.ts` |
| SQS | Queue `demo-queue`, batch consumer | `src/handlers/sqsConsumer.ts` |
| SNS | Topic `demo-topic`, publish via `POST /publish` | `src/services/sns.ts` |
| SSM Parameter Store | Parameter `/demo/config`, warm-cached at cold start | `src/services/ssm.ts` |

---

## Design notes

- **AWS SDK v3 clients are instantiated outside handler functions** (module-level singletons) so they are reused across warm Lambda invocations, avoiding repeated connection overhead.
- **`IS_LOCAL=true`** switches all SDK clients to use `http://localhost:4566` as the endpoint. The S3 client additionally enables `forcePathStyle: true` which is required by LocalStack.
- **SSM warm cache**: `configPromise` fires at module import time. On cold starts the runtime awaits module initialization, so the first handler invocation already has the config. On warm invocations the cached value is returned synchronously.
- **SQS partial batch failure**: `sqsConsumer.ts` returns `{ batchItemFailures }` and `serverless.yml` sets `functionResponseType: ReportBatchItemFailures`, so only failed messages are retried — not the entire batch.
