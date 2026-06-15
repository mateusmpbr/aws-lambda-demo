/**
 * @group unit
 */
import { DynamoDBDocumentClient, GetCommand, PutCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { mockClient } from 'aws-sdk-client-mock';
import { getItem, listItems, putItem } from '../../src/services/dynamodb';
import type { Item } from '../../src/types/index';

const ddbMock = mockClient(DynamoDBDocumentClient);

beforeEach(() => ddbMock.reset());

const mockItem: Item = { id: 'abc-123', name: 'Widget', createdAt: '2024-01-01T00:00:00.000Z' };

describe('DynamoDB service', () => {
  describe('listItems()', () => {
    it('returns an empty array when the table is empty', async () => {
      ddbMock.on(ScanCommand).resolves({ Items: [] });
      expect(await listItems()).toEqual([]);
    });

    it('returns items from DynamoDB', async () => {
      ddbMock.on(ScanCommand).resolves({ Items: [mockItem] });
      expect(await listItems()).toEqual([mockItem]);
    });
  });

  describe('putItem()', () => {
    it('calls PutCommand with the correct item', async () => {
      ddbMock.on(PutCommand).resolves({});
      await expect(putItem(mockItem)).resolves.toBeUndefined();
      const calls = ddbMock.commandCalls(PutCommand);
      expect(calls).toHaveLength(1);
      expect(calls[0].args[0].input.Item).toEqual(mockItem);
    });
  });

  describe('getItem()', () => {
    it('returns null when item is not found', async () => {
      ddbMock.on(GetCommand).resolves({ Item: undefined });
      expect(await getItem('nonexistent')).toBeNull();
    });

    it('returns the item when found', async () => {
      ddbMock.on(GetCommand).resolves({ Item: mockItem });
      expect(await getItem('abc-123')).toEqual(mockItem);
    });
  });
});
