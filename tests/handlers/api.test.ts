/**
 * @group unit
 */
import { DynamoDBDocumentClient, PutCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { SSMClient, GetParameterCommand } from '@aws-sdk/client-ssm';
import { mockClient } from 'aws-sdk-client-mock';
import type { APIGatewayProxyEvent, Context } from 'aws-lambda';

process.env.IS_LOCAL = 'false';
process.env.DYNAMODB_TABLE = 'Items';
process.env.SNS_TOPIC_ARN = 'arn:aws:sns:us-east-1:123456789012:demo-topic';
process.env.SSM_PARAM_PATH = '/demo/config';

const ddbMock = mockClient(DynamoDBDocumentClient);
const snsMock = mockClient(SNSClient);
const ssmMock = mockClient(SSMClient);

ssmMock
  .on(GetParameterCommand)
  .resolves({ Parameter: { Value: '{"featureFlag":true}' } });

import { getItems, postItems, publishSns } from '../../src/handlers/api';

const mockContext = {} as Context;
const mockCallback = jest.fn();

function buildEvent(overrides: Partial<APIGatewayProxyEvent> = {}): APIGatewayProxyEvent {
  return {
    body: null,
    headers: {},
    multiValueHeaders: {},
    httpMethod: 'GET',
    isBase64Encoded: false,
    path: '/items',
    pathParameters: null,
    queryStringParameters: null,
    multiValueQueryStringParameters: null,
    stageVariables: null,
    requestContext: {
      requestId: 'test-request-id',
    } as APIGatewayProxyEvent['requestContext'],
    resource: '',
    ...overrides,
  };
}

beforeEach(() => {
  ddbMock.reset();
  snsMock.reset();
  ssmMock.on(GetParameterCommand).resolves({ Parameter: { Value: '{"featureFlag":true}' } });
});

describe('GET /items handler', () => {
  it('returns 200 with the items list', async () => {
    ddbMock.on(ScanCommand).resolves({ Items: [{ id: '1', name: 'Test', createdAt: '...' }] });
    const result = await getItems(buildEvent(), mockContext, mockCallback);
    expect(result?.statusCode).toBe(200);
    const body = JSON.parse(result?.body ?? '{}') as { items: unknown[] };
    expect(body.items).toHaveLength(1);
  });

  it('returns 200 with empty array when no items exist', async () => {
    ddbMock.on(ScanCommand).resolves({ Items: [] });
    const result = await getItems(buildEvent(), mockContext, mockCallback);
    expect(result?.statusCode).toBe(200);
    const body = JSON.parse(result?.body ?? '{}') as { items: unknown[] };
    expect(body.items).toHaveLength(0);
  });

  it('returns 500 when DynamoDB throws', async () => {
    ddbMock.on(ScanCommand).rejects(new Error('DynamoDB unavailable'));
    const result = await getItems(buildEvent(), mockContext, mockCallback);
    expect(result?.statusCode).toBe(500);
  });
});

describe('POST /items handler', () => {
  it('returns 400 when body is missing', async () => {
    const result = await postItems(buildEvent({ httpMethod: 'POST' }), mockContext, mockCallback);
    expect(result?.statusCode).toBe(400);
  });

  it('returns 400 when name is missing from body', async () => {
    const result = await postItems(
      buildEvent({ httpMethod: 'POST', body: JSON.stringify({}) }),
      mockContext,
      mockCallback,
    );
    expect(result?.statusCode).toBe(400);
  });

  it('returns 201 with the created item', async () => {
    ddbMock.on(PutCommand).resolves({});
    const result = await postItems(
      buildEvent({ httpMethod: 'POST', body: JSON.stringify({ name: 'Widget' }) }),
      mockContext,
      mockCallback,
    );
    expect(result?.statusCode).toBe(201);
    const body = JSON.parse(result?.body ?? '{}') as { item: { name: string; id: string } };
    expect(body.item.name).toBe('Widget');
    expect(body.item.id).toBeDefined();
  });

  it('returns 500 when DynamoDB throws', async () => {
    ddbMock.on(PutCommand).rejects(new Error('write failed'));
    const result = await postItems(
      buildEvent({ httpMethod: 'POST', body: JSON.stringify({ name: 'Fail' }) }),
      mockContext,
      mockCallback,
    );
    expect(result?.statusCode).toBe(500);
  });
});

describe('POST /publish handler', () => {
  it('returns 400 when body is missing', async () => {
    const result = await publishSns(
      buildEvent({ httpMethod: 'POST' }),
      mockContext,
      mockCallback,
    );
    expect(result?.statusCode).toBe(400);
  });

  it('returns 400 when message field is missing', async () => {
    const result = await publishSns(
      buildEvent({ httpMethod: 'POST', body: JSON.stringify({ subject: 'only subject' }) }),
      mockContext,
      mockCallback,
    );
    expect(result?.statusCode).toBe(400);
  });

  it('returns 200 with messageId on success', async () => {
    snsMock.on(PublishCommand).resolves({ MessageId: 'sns-msg-123' });
    const result = await publishSns(
      buildEvent({ httpMethod: 'POST', body: JSON.stringify({ message: 'hello' }) }),
      mockContext,
      mockCallback,
    );
    expect(result?.statusCode).toBe(200);
    const body = JSON.parse(result?.body ?? '{}') as { messageId: string };
    expect(body.messageId).toBe('sns-msg-123');
  });

  it('returns 500 when SNS throws', async () => {
    snsMock.on(PublishCommand).rejects(new Error('SNS error'));
    const result = await publishSns(
      buildEvent({ httpMethod: 'POST', body: JSON.stringify({ message: 'boom' }) }),
      mockContext,
      mockCallback,
    );
    expect(result?.statusCode).toBe(500);
  });
});
