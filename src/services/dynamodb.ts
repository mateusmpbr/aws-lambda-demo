import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import type { Item } from '../types/index';

const rawClient = new DynamoDBClient({
  region: process.env.AWS_REGION ?? 'us-east-1',
  ...(process.env.IS_LOCAL === 'true' && {
    endpoint: 'http://localhost:4566',
    credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  }),
});

const ddb = DynamoDBDocumentClient.from(rawClient, {
  marshallOptions: { removeUndefinedValues: true },
});

const TABLE = process.env.DYNAMODB_TABLE ?? 'Items';

export async function listItems(): Promise<Item[]> {
  const result = await ddb.send(new ScanCommand({ TableName: TABLE }));
  return (result.Items ?? []) as Item[];
}

export async function getItem(id: string): Promise<Item | null> {
  const result = await ddb.send(new GetCommand({ TableName: TABLE, Key: { id } }));
  return (result.Item as Item | undefined) ?? null;
}

export async function putItem(item: Item): Promise<void> {
  await ddb.send(new PutCommand({ TableName: TABLE, Item: item }));
}
