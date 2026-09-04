/**
 * @file Determines whether to CREATE or UPDATE the CloudFormation stack.
 */

import {
  CloudFormationClient,
  DescribeStacksCommand
} from '@aws-sdk/client-cloudformation';

/**
 * Determines whether to CREATE a new stack or UPDATE an existing one.
 */
async function shouldCreateStack(
  cfn: CloudFormationClient,
  stackName: string
): Promise<boolean> {
  let result;

  try {
    result = await cfn.send(new DescribeStacksCommand({ StackName: stackName }));

  } catch {
    return true;

  }

  const [stack] = result.Stacks ?? [];
  const shouldCreate = !stack || stack.StackStatus === 'REVIEW_IN_PROGRESS';

  return shouldCreate;
}

export default shouldCreateStack;
