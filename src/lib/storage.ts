import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { randomUUID } from "crypto";

const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const s3 = new S3Client({
  region: process.env.S3_REGION ?? "us-east-1",
  endpoint: process.env.S3_ENDPOINT ?? "http://localhost:9000",
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY ?? "minioadmin",
    secretAccessKey: process.env.S3_SECRET_KEY ?? "minioadmin123",
  },
});

const BUCKET = process.env.S3_BUCKET ?? "tkd-uploads";

let bucketVerified = false;

export async function ensureBucketExists(): Promise<void> {
  if (bucketVerified) return;
  try {
    await s3.send(new HeadBucketCommand({ Bucket: BUCKET }));
    bucketVerified = true;
  } catch {
    await s3.send(new CreateBucketCommand({ Bucket: BUCKET }));
    bucketVerified = true;
  }
}

export async function uploadFileToMinio(
  file: File,
  keyPrefix: string,
  allowSvg = false,
): Promise<string> {
  if (file.size === 0) {
    throw new Error("File kosong.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("Ukuran file maksimal 5 MB.");
  }

  const ext = allowSvg && file.type === "image/svg+xml" ? "svg" : ALLOWED_MIME_TYPES[file.type];
  if (!ext) {
    throw new Error("Format file harus JPG, PNG, WEBP, atau PDF.");
  }

  await ensureBucketExists();

  const key = `${keyPrefix}/${Date.now()}-${randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: buffer,
      ContentType: file.type,
    })
  );

  return key;
}

export async function getFileFromMinio(key: string) {
  const response = await s3.send(
    new GetObjectCommand({
      Bucket: BUCKET,
      Key: key,
    })
  );
  return response;
}
