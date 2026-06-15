import type { S3Event, S3Handler } from 'aws-lambda';
import type { StructuredLog } from '../types/index';

function log(
  level: StructuredLog['level'],
  message: string,
  extra?: Record<string, unknown>,
): void {
  console.log(JSON.stringify({ level, message, ...extra } as StructuredLog));
}

export const handler: S3Handler = async (event: S3Event): Promise<void> => {
  const records = event.Records ?? [];
  log('INFO', 'S3 event received', { recordCount: records.length });

  for (const record of records) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));
    const size = record.s3.object.size;
    const eventName = record.eventName;

    log('INFO', 'S3 object created', { bucket, key, size, eventName });
  }
};
