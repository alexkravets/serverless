/**
 * @file Empties the deployment S3 bucket and deletes the CloudFormation stack.
 */

import {
  S3Client,
  ListObjectVersionsCommand,
  DeleteObjectsCommand,
  DeleteBucketCommand,
} from '@aws-sdk/client-s3';
import {
  CloudFormationClient,
  DeleteStackCommand,
  waitUntilStackDeleteComplete,
} from '@aws-sdk/client-cloudformation';

import getConfig, { type Env } from './getConfig';
import getDeploymentMeta from './getDeploymentMeta';

/**
 * Empties a versioned S3 deployment bucket, then deletes the bucket itself.
 */
async function deleteBucket(s3: S3Client, bucket: string): Promise<void> {
  console.log(`Emptying deployment bucket ${bucket}...`);

  let keyMarker: string | undefined;
  let versionIdMarker: string | undefined;

  while (true) {
    const result = await s3.send(new ListObjectVersionsCommand({
      Bucket: bucket,
      KeyMarker: keyMarker,
      VersionIdMarker: versionIdMarker,
    }));

    const objects = [
      ...(result.Versions ?? []),
      ...(result.DeleteMarkers ?? []),
    ].map(({ Key, VersionId }) => ({
      Key: Key!,
      VersionId,
    }));

    const hasObjects = objects.length > 0;

    if (hasObjects) {
      await s3.send(new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: { Objects: objects },
      }));
    }

    if (!result.IsTruncated) break;

    keyMarker = result.NextKeyMarker;
    versionIdMarker = result.NextVersionIdMarker;
  }

  await s3.send(new DeleteBucketCommand({ Bucket: bucket }));
  console.log(`Deployment bucket ${bucket} deleted.`);
}

/**
 * Empties and deletes the deployment bucket, then deletes the CFN stack.
 */
async function deleteStack(env?: Env): Promise<void> {
  const config = getConfig(env);

  const {
    region,
    profile,
    stackName,
  } = getDeploymentMeta(config);

  if (profile) {
    process.env.AWS_PROFILE = profile;
  }

  const clientConfig = { region };
  const s3 = new S3Client(clientConfig);
  const cfn = new CloudFormationClient(clientConfig);
  const bucketRegion = region ?? 'us-east-1';
  const bucket = `${stackName}-${bucketRegion}-deployments`;

  try {
    await deleteBucket(s3, bucket);
  } catch (err) {
    const isMissingBucket = (err as { name?: string }).name === 'NoSuchBucket';

    if (!isMissingBucket) throw err;
  }

  console.log(`Deleting stack ${stackName}...`);

  await cfn.send(new DeleteStackCommand({ StackName: stackName }));
  await waitUntilStackDeleteComplete({
    client: cfn,
    maxWaitTime: 600,
  }, { StackName: stackName });

  console.log(`Stack ${stackName} deleted.`);
}

export default deleteStack;
