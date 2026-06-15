import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';

const s3Client = new S3Client({
  region: process.env.AWS_REGION ?? 'us-east-1',
  ...(process.env.IS_LOCAL === 'true' && {
    endpoint: 'http://localhost:4566',
    credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
    forcePathStyle: true,
  }),
});

const BUCKET = process.env.S3_BUCKET ?? 'demo-bucket';

export async function putObject(
  key: string,
  body: string,
  contentType = 'application/json',
): Promise<void> {
  await s3Client.send(
    new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: body, ContentType: contentType }),
  );
}

export async function getObjectAsString(key: string): Promise<string> {
  const result = await s3Client.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
  if (result.Body === undefined) {
    throw new Error(`S3 object ${key} has no body`);
  }
  return result.Body.transformToString();
}
