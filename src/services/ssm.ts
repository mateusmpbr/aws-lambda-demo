import { SSMClient, GetParameterCommand } from '@aws-sdk/client-ssm';
import type { StructuredLog } from '../types/index';

const ssmClient = new SSMClient({
  region: process.env.AWS_REGION ?? 'us-east-1',
  ...(process.env.IS_LOCAL === 'true' && {
    endpoint: 'http://localhost:4566',
    credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  }),
});

let cachedConfig: Record<string, unknown> | null = null;

export async function getConfig(): Promise<Record<string, unknown>> {
  if (cachedConfig !== null) {
    return cachedConfig;
  }

  const paramPath = process.env.SSM_PARAM_PATH ?? '/demo/config';
  const command = new GetParameterCommand({ Name: paramPath, WithDecryption: true });
  const response = await ssmClient.send(command);

  const rawValue = response.Parameter?.Value;
  if (rawValue === undefined) {
    throw new Error(`SSM parameter ${paramPath} not found or has no value`);
  }

  cachedConfig = JSON.parse(rawValue) as Record<string, unknown>;

  const log: StructuredLog = { level: 'INFO', message: 'SSM config loaded', paramPath };
  console.log(JSON.stringify(log));

  return cachedConfig;
}

export const configPromise = getConfig();

export function _clearConfigCacheForTesting(): void {
  cachedConfig = null;
}
