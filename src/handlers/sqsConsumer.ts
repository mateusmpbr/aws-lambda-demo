import type { SQSBatchItemFailure, SQSBatchResponse, SQSEvent, SQSHandler } from 'aws-lambda';
import type { StructuredLog } from '../types/index';

function log(
  level: StructuredLog['level'],
  message: string,
  extra?: Record<string, unknown>,
): void {
  console.log(JSON.stringify({ level, message, ...extra } as StructuredLog));
}

interface QueueMessage {
  action: string;
  payload: Record<string, unknown>;
}

export const handler: SQSHandler = async (event: SQSEvent): Promise<SQSBatchResponse> => {
  const records = event.Records ?? [];
  log('INFO', 'SQS batch received', { batchSize: records.length });

  const batchItemFailures: SQSBatchItemFailure[] = [];

  for (const record of records) {
    try {
      const body = JSON.parse(record.body) as QueueMessage;
      log('INFO', 'Processing SQS message', { messageId: record.messageId, action: body.action });

      if (!body.action) {
        throw new Error('Missing required field: action');
      }

      log('INFO', 'SQS message processed successfully', { messageId: record.messageId });
    } catch (err) {
      log('ERROR', 'Failed to process SQS message', {
        messageId: record.messageId,
        error: String(err),
      });
      batchItemFailures.push({ itemIdentifier: record.messageId });
    }
  }

  return { batchItemFailures };
};
