/**
 * @file Uploads the deployment zip to S3 and removes the local copy.
 */

import * as fs from 'fs';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

/**
 * Uploads the deployment zip to S3 and removes the local copy.
 */
async function uploadZip(
  s3: S3Client,
  Bucket: string,
  zipPath: string
): Promise<string> {
  const Key = `${Date.now()}.zip`;
  const Body = fs.createReadStream(zipPath);
  const ContentType = 'application/zip';

  const command = new PutObjectCommand({
    Key,
    Body,
    Bucket,
    ContentType,
  });

  console.log(`Uploading to s3://${Bucket}/${Key}...`);
  await s3.send(command);

  fs.unlinkSync(zipPath);

  return Key;
}

export default uploadZip;
