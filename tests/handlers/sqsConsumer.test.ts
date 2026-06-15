/**
 * @group unit
 */
import type { SQSEvent, SQSRecord } from 'aws-lambda';
import { handler } from '../../src/handlers/sqsConsumer';

function buildSQSRecord(overrides: Partial<SQSRecord> = {}): SQSRecord {
  return {
    messageId: 'msg-001',
    receiptHandle: 'receipt-001',
    body: JSON.stringify({ action: 'CREATE', payload: { name: 'test' } }),
    attributes: {
      ApproximateReceiveCount: '1',
      SentTimestamp: '1000000000000',
      SenderId: 'sender-id',
      ApproximateFirstReceiveTimestamp: '1000000000001',
    },
    messageAttributes: {},
    md5OfBody: '',
    eventSource: 'aws:sqs',
    eventSourceARN: 'arn:aws:sqs:us-east-1:123456789012:demo-queue',
    awsRegion: 'us-east-1',
    ...overrides,
  };
}

describe('SQS consumer handler', () => {
  it('processes all valid messages and returns no failures', async () => {
    const event: SQSEvent = {
      Records: [buildSQSRecord(), buildSQSRecord({ messageId: 'msg-002' })],
    };
    const result = await handler(event, {} as never, jest.fn());
    expect(result?.batchItemFailures).toHaveLength(0);
  });

  it('adds failed messages to batchItemFailures', async () => {
    const event: SQSEvent = {
      Records: [
        buildSQSRecord({ messageId: 'msg-good' }),
        buildSQSRecord({
          messageId: 'msg-bad',
          body: JSON.stringify({ payload: {} }),
        }),
      ],
    };
    const result = await handler(event, {} as never, jest.fn());
    expect(result?.batchItemFailures).toHaveLength(1);
    expect(result?.batchItemFailures[0].itemIdentifier).toBe('msg-bad');
  });

  it('handles invalid JSON in message body gracefully', async () => {
    const event: SQSEvent = {
      Records: [buildSQSRecord({ messageId: 'msg-invalid', body: 'not json at all' })],
    };
    const result = await handler(event, {} as never, jest.fn());
    expect(result?.batchItemFailures).toHaveLength(1);
    expect(result?.batchItemFailures[0].itemIdentifier).toBe('msg-invalid');
  });

  it('processes a mix of valid and invalid messages', async () => {
    const event: SQSEvent = {
      Records: [
        buildSQSRecord({ messageId: 'msg-ok-1' }),
        buildSQSRecord({ messageId: 'msg-fail', body: 'bad json' }),
        buildSQSRecord({ messageId: 'msg-ok-2' }),
      ],
    };
    const result = await handler(event, {} as never, jest.fn());
    expect(result?.batchItemFailures).toHaveLength(1);
    expect(result?.batchItemFailures[0].itemIdentifier).toBe('msg-fail');
  });
});
