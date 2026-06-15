import type { APIGatewayProxyHandler, APIGatewayProxyResult } from 'aws-lambda';
import { v4 as uuidv4 } from 'uuid';
import { listItems, putItem } from '../services/dynamodb';
import { publishToTopic } from '../services/sns';
import { configPromise } from '../services/ssm';
import type { CreateItemRequest, Item, SnsPublishRequest, StructuredLog } from '../types/index';

function jsonResponse(statusCode: number, data: unknown): APIGatewayProxyResult {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify(data),
  };
}

function log(
  level: StructuredLog['level'],
  message: string,
  extra?: Record<string, unknown>,
): void {
  const entry: StructuredLog = { level, message, ...extra };
  console.log(JSON.stringify(entry));
}

export const getItems: APIGatewayProxyHandler = async (event) => {
  await configPromise;
  log('INFO', 'GET /items', { requestId: event.requestContext?.requestId });
  try {
    const items = await listItems();
    return jsonResponse(200, { items });
  } catch (err) {
    log('ERROR', 'Failed to list items', { error: String(err) });
    return jsonResponse(500, { message: 'Internal server error' });
  }
};

export const postItems: APIGatewayProxyHandler = async (event) => {
  await configPromise;
  log('INFO', 'POST /items', { requestId: event.requestContext?.requestId });
  try {
    if (!event.body) {
      return jsonResponse(400, { message: 'Request body is required' });
    }
    const { name } = JSON.parse(event.body) as CreateItemRequest;
    if (!name || typeof name !== 'string') {
      return jsonResponse(400, { message: 'Field "name" is required and must be a string' });
    }

    const item: Item = { id: uuidv4(), name, createdAt: new Date().toISOString() };
    await putItem(item);
    log('INFO', 'Item created', { id: item.id });
    return jsonResponse(201, { item });
  } catch (err) {
    log('ERROR', 'Failed to create item', { error: String(err) });
    return jsonResponse(500, { message: 'Internal server error' });
  }
};

export const publishSns: APIGatewayProxyHandler = async (event) => {
  await configPromise;
  log('INFO', 'POST /publish', { requestId: event.requestContext?.requestId });
  try {
    if (!event.body) {
      return jsonResponse(400, { message: 'Request body is required' });
    }
    const { message, subject } = JSON.parse(event.body) as SnsPublishRequest;
    if (!message) {
      return jsonResponse(400, { message: 'Field "message" is required' });
    }

    const messageId = await publishToTopic(message, subject);
    log('INFO', 'SNS message published', { messageId });
    return jsonResponse(200, { messageId });
  } catch (err) {
    log('ERROR', 'Failed to publish SNS message', { error: String(err) });
    return jsonResponse(500, { message: 'Internal server error' });
  }
};
