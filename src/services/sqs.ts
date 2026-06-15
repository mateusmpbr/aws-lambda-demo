import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';

const sqsClient = new SQSClient({
  region: process.env.AWS_REGION ?? 'us-east-1',
  ...(process.env.IS_LOCAL === 'true' && {
    endpoint: 'http://localhost:4566',
    credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  }),
});

const QUEUE_URL = process.env.SQS_QUEUE_URL ?? '';

export async function sendMessage(messageBody: string): Promise<string> {
  const result = await sqsClient.send(
    new SendMessageCommand({ QueueUrl: QUEUE_URL, MessageBody: messageBody }),
  );
  return result.MessageId ?? '';
}
