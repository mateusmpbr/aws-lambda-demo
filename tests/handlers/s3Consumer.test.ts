/**
 * @group unit
 */
import type { S3Event, S3EventRecord } from 'aws-lambda';
import { handler } from '../../src/handlers/s3Consumer';

function buildS3Record(overrides: Partial<S3EventRecord> = {}): S3EventRecord {
  return {
    eventVersion: '2.1',
    eventSource: 'aws:s3',
    awsRegion: 'us-east-1',
    eventTime: '2024-01-01T00:00:00.000Z',
    eventName: 'ObjectCreated:Put',
    userIdentity: { principalId: 'test' },
    requestParameters: { sourceIPAddress: '127.0.0.1' },
    responseElements: {
      'x-amz-request-id': 'req-001',
      'x-amz-id-2': 'id-002',
    },
    s3: {
      s3SchemaVersion: '1.0',
      configurationId: 'test',
      bucket: {
        name: 'demo-bucket',
        ownerIdentity: { principalId: 'owner' },
        arn: 'arn:aws:s3:::demo-bucket',
      },
      object: {
        key: 'uploads%2Ftest-file.json',
        size: 1024,
        eTag: 'etag-001',
        sequencer: 'seq-001',
      },
    },
    ...overrides,
  };
}

describe('S3 consumer handler', () => {
  it('processes a single S3 record without error', async () => {
    const event: S3Event = { Records: [buildS3Record()] };
    await expect(handler(event, {} as never, jest.fn())).resolves.toBeUndefined();
  });

  it('processes multiple records', async () => {
    const event: S3Event = {
      Records: [
        buildS3Record(),
        buildS3Record({ eventName: 'ObjectCreated:Copy' }),
      ],
    };
    await expect(handler(event, {} as never, jest.fn())).resolves.toBeUndefined();
  });

  it('decodes URL-encoded keys with + signs correctly', async () => {
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const record = buildS3Record();
    record.s3.object.key = 'folder/my+file+name.json';
    const event: S3Event = { Records: [record] };
    await handler(event, {} as never, jest.fn());
    const logCalls = consoleSpy.mock.calls.map((c) => c[0] as string);
    const createdLog = logCalls.find((l) => l.includes('S3 object created'));
    expect(createdLog).toBeDefined();
    expect(createdLog).toContain('my file name.json');
    consoleSpy.mockRestore();
  });
});
