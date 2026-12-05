import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const {
  getSignedUrlMock,
  putObjectCommandMock,
  getObjectCommandMock,
  s3ClientMock,
} = vi.hoisted(() => ({
  getSignedUrlMock: vi.fn(),
  putObjectCommandMock: vi.fn(function PutObjectCommandMock(input: unknown) {
    return { input };
  }),
  getObjectCommandMock: vi.fn(function GetObjectCommandMock(input: unknown) {
    return { input };
  }),
  s3ClientMock: vi.fn(function S3ClientMock() {
    return {};
  }),
}));

vi.mock('@aws-sdk/client-s3', () => ({
  S3Client: s3ClientMock,
  PutObjectCommand: putObjectCommandMock,
  GetObjectCommand: getObjectCommandMock,
}));

vi.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: getSignedUrlMock,
}));

import {
  getPresignedDownloadUrl,
  getPutPresignedUrlForProfile,
} from '../../src/services/s3.service.ts';

describe('s3.service', () => {
  beforeEach(() => {
    vi.stubEnv('S3_ACCESS_KEY', 'test-access-key');
    vi.stubEnv('S3_SECRET_KEY', 'test-secret-key');
    vi.stubEnv('S3_BUCKET_NAME', 'test-bucket');
    vi.stubEnv('S3_REGION', 'us-east-1');
    getSignedUrlMock.mockResolvedValue('https://signed.example/object');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe('getPutPresignedUrlForProfile', () => {
    it('creates a safe profile picture key and signs a content-type upload', async () => {
      const result = await getPutPresignedUrlForProfile(
        '../../My Avatar.png',
        'IMAGE/PNG',
      );

      expect(result.fileKey).toMatch(
        /^images\/profile-pictures\/My-Avatar\.png_[0-9a-f-]{36}$/,
      );
      expect(putObjectCommandMock).toHaveBeenCalledWith({
        Bucket: 'test-bucket',
        Key: result.fileKey,
        ContentType: 'image/png',
      });
      expect(getSignedUrlMock).toHaveBeenCalledWith(
        expect.anything(),
        { input: expect.objectContaining({ Key: result.fileKey }) },
        {
          expiresIn: 300,
          signableHeaders: new Set(['content-type']),
        },
      );
      expect(result.preSignedURL).toBe('https://signed.example/object');
    });

    it('rejects an empty file name', async () => {
      await expect(
        getPutPresignedUrlForProfile('   ', 'image/png'),
      ).rejects.toThrow('File name is required.');
    });

    it('rejects an invalid content type', async () => {
      await expect(
        getPutPresignedUrlForProfile('avatar.png', 'not-a-content-type'),
      ).rejects.toThrow(
        'A valid content type such as image/png is required.',
      );
    });

    it('reports every missing S3 environment variable', async () => {
      vi.stubEnv('S3_ACCESS_KEY', undefined);
      vi.stubEnv('S3_SECRET_KEY', undefined);
      vi.stubEnv('S3_BUCKET_NAME', undefined);

      await expect(
        getPutPresignedUrlForProfile('avatar.png', 'image/png'),
      ).rejects.toThrow(
        'Missing required environment variables: S3_ACCESS_KEY, S3_SECRET_KEY, S3_BUCKET_NAME',
      );
    });
  });

  describe('getPresignedDownloadUrl', () => {
    it('signs a GET request for an existing object key', async () => {
      const fileKey = 'images/profile-pictures/avatar.png_123';
      const url = await getPresignedDownloadUrl(fileKey);

      expect(getObjectCommandMock).toHaveBeenCalledWith({
        Bucket: 'test-bucket',
        Key: fileKey,
      });
      expect(getSignedUrlMock).toHaveBeenCalledWith(
        expect.anything(),
        { input: { Bucket: 'test-bucket', Key: fileKey } },
        { expiresIn: 300 },
      );
      expect(url).toBe('https://signed.example/object');
    });

    it('accepts a custom expiry for the signed URL', async () => {
      const fileKey = 'images/profile-pictures/avatar.png_123';

      await getPresignedDownloadUrl(fileKey, 60 * 60);

      expect(getSignedUrlMock).toHaveBeenCalledWith(
        expect.anything(),
        { input: { Bucket: 'test-bucket', Key: fileKey } },
        { expiresIn: 60 * 60 },
      );
    });

    it('rejects an empty file key', async () => {
      await expect(getPresignedDownloadUrl('  ')).rejects.toThrow(
        'File key is required.',
      );
    });

    it('rejects absolute and parent-directory keys', async () => {
      await expect(
        getPresignedDownloadUrl('/images/profile-pictures/avatar.png'),
      ).rejects.toThrow('File key must be a relative S3 object key.');
      await expect(
        getPresignedDownloadUrl('../secrets.txt'),
      ).rejects.toThrow('File key must be a relative S3 object key.');
    });
  });
});
