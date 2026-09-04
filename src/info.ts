/**
 * @file Prints CloudFormation stack outputs for a deployed environment.
 */

import { CloudFormationClient, DescribeStacksCommand } from '@aws-sdk/client-cloudformation';

import getConfig, { type Env } from './getConfig';
import getDeploymentMeta from './getDeploymentMeta';

/**
 * Prints CloudFormation stack outputs for a deployed environment.
 */
async function info(env?: Env): Promise<void> {
  const config = getConfig(env);

  const {
    region,
    profile,
    stackName,
  } = getDeploymentMeta(config);

  if (profile) {
    process.env.AWS_PROFILE = profile;
  }

  const cfn = new CloudFormationClient({ region });

  const result = await cfn.send(new DescribeStacksCommand({ StackName: stackName }));
  const [stack] = result.Stacks ?? [];

  if (!stack) {
    console.log(`Stack ${stackName} not found.`);

    return;
  }

  console.log(`\nStack: ${stack.StackName}`);
  console.log(`Status: ${stack.StackStatus}`);

  const hasOutputs = stack.Outputs?.length;

  if (hasOutputs) {
    console.log('\nOutputs:');

    for (const output of stack.Outputs!) {
      console.log(`  ${output.OutputKey}: ${output.OutputValue}`);
    }
  }
}

export default info;
