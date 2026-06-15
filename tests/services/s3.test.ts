/**
 * @group unit
 */
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { mockClient } from 'aws-sdk-client-mock';
import { getObjectAsString, putObject } from '../../src/services/s3';

const s3Mock = mockClient(S3Client);

beforeEach(() => s3Mock.reset());

describe('S3 service', () => {
  describe('putObject()', () => {
    it('sends PutObjectCommand with correct parameters', async () => {
      s3Mock.on(PutObjectCommand).resolves({});
      await expect(putObject('test-key.json', '{"foo":"bar"}')).resolves.toBeUndefined();
      const calls = s3Mock.commandCalls(PutObjectCommand);
      expect(calls).toHaveLength(1);
      expect(calls[0].args[0].input.Key).toBe('test-key.json');
      expect(calls[0].args[0].input.Body).toBe('{"foo":"bar"}');
    });

    it('defaults ContentType to application/json', async () => {
      s3Mock.on(PutObjectCommand).resolves({});
      await putObject('key', 'body');
      const calls = s3Mock.commandCalls(PutObjectCommand);
      expect(calls[0].args[0].input.ContentType).toBe('application/json');
    });
  });

  describe('getObjectAsString()', () => {
    it('throws when the body is undefined', async () => {
      s3Mock.on(GetObjectCommand).resolves({ Body: undefined });
      await expect(getObjectAsString('missing.json')).rejects.toThrow('has no body');
    });
  });
});
