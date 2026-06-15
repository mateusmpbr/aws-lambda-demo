/**
 * @group integration
 */
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { ReceiveMessageCommand, SendMessageCommand, SQSClient } from '@aws-sdk/client-sqs';
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';

// @integration — requires LocalStack on localhost:4566 and setup-local.sh to have run

const ENDPOINT = 'http://localhost:4566';
const REGION = 'us-east-1';
const ACCOUNT_ID = '000000000000';
const CREDS = { accessKeyId: 'test', secretAccessKey: 'test' };
const cfg = { region: REGION, endpoint: ENDPOINT, credentials: CREDS };

const ddbRaw = new DynamoDBClient(cfg);
const ddb = DynamoDBDocumentClient.from(ddbRaw);
const s3 = new S3Client({ ...cfg, forcePathStyle: true });
const sqs = new SQSClient(cfg);
const sns = new SNSClient(cfg);
const ssm = new SSMClient(cfg);

describe('@integration LocalStack integration tests', () => {
  describe('DynamoDB', () => {
    it('can write and read an item', async () => {
      const testItem = {
        id: `integ-test-${Date.now()}`,
        name: 'Integration Item',
        createdAt: new Date().toISOString(),
      };
      await ddb.send(new PutCommand({ TableName: 'Items', Item: testItem }));
      const result = await ddb.send(
        new GetCommand({ TableName: 'Items', Key: { id: testItem.id } }),
      );
      expect(result.Item?.name).toBe('Integration Item');
    });
  });

  describe('S3', () => {
    it('can upload and retrieve an object', async () => {
      const key = `integ-test-${Date.now()}.txt`;
      await s3.send(new PutObjectCommand({ Bucket: 'demo-bucket', Key: key, Body: 'hello world' }));
      const result = await s3.send(new GetObjectCommand({ Bucket: 'demo-bucket', Key: key }));
      expect(await result.Body?.transformToString()).toBe('hello world');
    });
  });

  describe('SQS', () => {
    it('can send and receive a message', async () => {
      const queueUrl = `${ENDPOINT}/${ACCOUNT_ID}/demo-queue`;
      await sqs.send(
        new SendMessageCommand({ QueueUrl: queueUrl, MessageBody: 'integ-test-msg' }),
      );
      const recv = await sqs.send(
        new ReceiveMessageCommand({ QueueUrl: queueUrl, MaxNumberOfMessages: 1 }),
      );
      expect(recv.Messages).toBeDefined();
      expect(recv.Messages?.[0]?.Body).toBe('integ-test-msg');
    });
  });

  describe('SNS', () => {
    it('can publish to demo-topic without error', async () => {
      const topicArn = `arn:aws:sns:${REGION}:${ACCOUNT_ID}:demo-topic`;
      const result = await sns.send(
        new PublishCommand({ TopicArn: topicArn, Message: 'integ-test-sns' }),
      );
      expect(result.MessageId).toBeDefined();
    });
  });

  describe('SSM', () => {
    it('can retrieve the /demo/config parameter', async () => {
      const result = await ssm.send(new GetParameterCommand({ Name: '/demo/config' }));
      expect(result.Parameter?.Value).toBeDefined();
      const parsed = JSON.parse(result.Parameter?.Value ?? '') as Record<string, unknown>;
      expect(parsed).toHaveProperty('featureFlag');
    });
  });
});
