/**
 * @group unit
 */
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { mockClient } from 'aws-sdk-client-mock';
import { publishToTopic } from '../../src/services/sns';

const snsMock = mockClient(SNSClient);

beforeEach(() => snsMock.reset());

describe('SNS service', () => {
  describe('publishToTopic()', () => {
    it('returns the MessageId on success', async () => {
      snsMock.on(PublishCommand).resolves({ MessageId: 'sns-msg-001' });
      const id = await publishToTopic('Hello SNS');
      expect(id).toBe('sns-msg-001');
    });

    it('returns empty string when MessageId is undefined', async () => {
      snsMock.on(PublishCommand).resolves({});
      expect(await publishToTopic('test')).toBe('');
    });

    it('sends message and optional subject', async () => {
      snsMock.on(PublishCommand).resolves({ MessageId: 'sns-msg-002' });
      await publishToTopic('body text', 'My Subject');
      const calls = snsMock.commandCalls(PublishCommand);
      expect(calls[0].args[0].input.Message).toBe('body text');
      expect(calls[0].args[0].input.Subject).toBe('My Subject');
    });
  });
});
