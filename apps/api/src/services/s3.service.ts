import { randomUUID } from 'node:crypto';
import { basename } from 'node:path';
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import 'dotenv/config';

const DEFAULT_REGION = 'us-east-1';
const PRESIGNED_URL_TTL_SECONDS = 300;
const PROFILE_PICTURE_PREFIX = 'images/profile-pictures';
const MAX_FILE_NAME_LENGTH = 200;
const CONTENT_TYPE_PATTERN =
  /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/i;

interface S3Config {
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  region: string;
}

export interface PresignedUpload {
  preSignedURL: string;
  fileKey: string;
}

function readS3Config(): S3Config {
  const accessKeyId = process.env['S3_ACCESS_KEY']?.trim();
  const secretAccessKey = process.env['S3_SECRET_KEY']?.trim();
  const bucketName = process.env['S3_BUCKET_NAME']?.trim();
  const region = process.env['S3_REGION']?.trim() || DEFAULT_REGION;

  if (!accessKeyId || !secretAccessKey || !bucketName) {
    const missing = [
      ...(accessKeyId ? [] : ['S3_ACCESS_KEY']),
      ...(secretAccessKey ? [] : ['S3_SECRET_KEY']),
      ...(bucketName ? [] : ['S3_BUCKET_NAME']),
    ];

    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}`,
    );
  }

  return { accessKeyId, secretAccessKey, bucketName, region };
}

let s3Client: S3Client | undefined;

function getS3Client(config: S3Config): S3Client {
  s3Client ??= new S3Client({
    region: config.region,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });

  return s3Client;
}

function normalizeFileName(fileName: string): string {
  const trimmed = fileName.trim();

  if (trimmed.length === 0) {
    throw new Error('File name is required.');
  }

  const safeName = basename(trimmed)
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '');

  if (safeName.length === 0) {
    throw new Error('File name must contain at least one letter or number.');
  }

  return safeName.slice(0, MAX_FILE_NAME_LENGTH);
}

function normalizeContentType(contentType: string): string {
  const trimmed = contentType.trim().toLowerCase();

  if (!CONTENT_TYPE_PATTERN.test(trimmed)) {
    throw new Error('A valid content type such as image/png is required.');
  }

  return trimmed;
}

function normalizeFileKey(fileKey: string): string {
  const trimmed = fileKey.trim();

  if (trimmed.length === 0) {
    throw new Error('File key is required.');
  }

  if (
    trimmed.startsWith('/') ||
    trimmed.split('/').some((segment) => segment === '..')
  ) {
    throw new Error('File key must be a relative S3 object key.');
  }

  return trimmed;
}

export async function getPutPresignedUrlForProfile(
  fileName: string,
  contentType: string,
): Promise<PresignedUpload> {
  const config = readS3Config();
  const safeFileName = normalizeFileName(fileName);
  const safeContentType = normalizeContentType(contentType);
  const fileKey = `${PROFILE_PICTURE_PREFIX}/${safeFileName}_${randomUUID()}`;

  const command = new PutObjectCommand({
    Bucket: config.bucketName,
    Key: fileKey,
    ContentType: safeContentType,
  });

  const preSignedURL = await getSignedUrl(getS3Client(config), command, {
    expiresIn: PRESIGNED_URL_TTL_SECONDS,
    signableHeaders: new Set(['content-type']),
  });

  return { preSignedURL, fileKey };
}

export async function getPresignedDownloadUrl(
  fileKey: string,
  expiresInSeconds: number = PRESIGNED_URL_TTL_SECONDS,
): Promise<string> {
  const config = readS3Config();
  const safeFileKey = normalizeFileKey(fileKey);

  const command = new GetObjectCommand({
    Bucket: config.bucketName,
    Key: safeFileKey,
  });

  return getSignedUrl(getS3Client(config), command, {
    expiresIn: expiresInSeconds,
  });
}
