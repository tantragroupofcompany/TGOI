import "server-only";
import {
  S3Client,
  HeadBucketCommand,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
let client: S3Client | undefined;
function config() {
  const bucket = process.env.STORAGE_BUCKET;
  if (!bucket) throw Error("Object storage is not configured.");
  return {
    bucket,
    client: (client ??= new S3Client({
      region: process.env.AWS_REGION || "us-east-1",
      forcePathStyle: true,
      disableHostPrefix: true,
    })),
  };
}
export function objectStorage() {
  if (process.env.STORAGE_PROVIDER === "s3") {
    if (!/^postgres(?:ql)?:\/\//.test(process.env.DATABASE_URL || ""))
      throw Error("Object metadata requires PostgreSQL.");
    return true;
  }
  if (process.env.VERCEL) throw Error("Durable object storage is required.");
  return false;
}
export async function putObject(key: string, bytes: Buffer, mime: string) {
  const { client, bucket } = config();
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: bytes,
      ContentType: mime,
      IfNoneMatch: "*",
    }),
  );
}
export async function readObject(key: string) {
  const { client, bucket } = config();
  const { Body } = await client.send(
    new GetObjectCommand({ Bucket: bucket, Key: key }),
  );
  if (!Body) throw Error("Object unavailable");
  return Buffer.from(await Body.transformToByteArray());
}
export async function deleteObject(key: string) {
  const { client, bucket } = config();
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

export async function checkStorageAccess() {
  if (objectStorage()) {
    const {client,bucket} = config();
    await client.send(new HeadBucketCommand({Bucket:bucket}), {abortSignal:AbortSignal.timeout(4000)});
  }
}
