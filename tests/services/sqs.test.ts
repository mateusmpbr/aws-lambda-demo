/**
 * @group unit
 */
import { SendMessageCommand, SQSClient } from '@aws-sdk/client-sqs';
import { mockClient } from 'aws-sdk-client-mock';
import { sendMessage } from '../../src/services/sqs';

const sqsMock = mockClient(SQSClient);

beforeEach(() => sqsMock.reset());

describe('SQS service', () => {
  describe('sendMessage()', () => {
    it('returns the MessageId on success', async () => {
      sqsMock.on(SendMessageCommand).resolves({ MessageId: 'msg-001' });
      const id = await sendMessage('{"action":"test"}');
      expect(id).toBe('msg-001');
    });

    it('returns empty string when MessageId is undefined', async () => {
      sqsMock.on(SendMessageCommand).resolves({});
      const id = await sendMessage('{}');
      expect(id).toBe('');
    });

    it('sends the correct message body', async () => {
      sqsMock.on(SendMessageCommand).resolves({ MessageId: 'msg-002' });
      await sendMessage('hello world');
      const calls = sqsMock.commandCalls(SendMessageCommand);
      expect(calls[0].args[0].input.MessageBody).toBe('hello world');
    });
  });
});
