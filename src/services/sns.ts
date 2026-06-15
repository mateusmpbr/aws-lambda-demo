import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';

const snsClient = new SNSClient({
  region: process.env.AWS_REGION ?? 'us-east-1',
  ...(process.env.IS_LOCAL === 'true' && {
    endpoint: 'http://localhost:4566',
    credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  }),
});

const TOPIC_ARN = process.env.SNS_TOPIC_ARN ?? '';

export async function publishToTopic(message: string, subject?: string): Promise<string> {
  const result = await snsClient.send(
    new PublishCommand({ TopicArn: TOPIC_ARN, Message: message, Subject: subject }),
  );
  return result.MessageId ?? '';
}
