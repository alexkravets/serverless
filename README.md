# @kravc/serverless

CloudFormation-based deployment tool for [@kravc/dos](https://github.com/alexkravets/dos) services. Generates a CloudFormation template from environment-specific config and deploys via AWS SDK — no Serverless Framework required.

## Install

```sh
npm i --save-dev @kravc/serverless
```

**Requirements:** AWS credentials configured — via a profile in `~/.aws/credentials` or environment variables such as `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`. See [AWS Deployment Profile](#aws-deployment-profile) for a least-privilege IAM user setup.

## AWS Deployment Profile

Recipe for a dedicated IAM user with the minimum permissions needed to deploy any `@kravc/dos` service in your AWS account.

The policy scopes by the resource naming conventions that `@kravc/serverless` emits (`*-lambdaRole` IAM roles, `*-deployments` S3 buckets, `/aws/lambda/*` log groups), so the same credentials manage multiple services.

### 1. Create the IAM Policy

In the AWS Console: **IAM → Policies → Create policy → JSON**.

Paste the policy below, replacing `<ACCOUNT_ID>` with your 12-digit AWS account ID. Name it `serverless-deploy`.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "Identity",
      "Effect": "Allow",
      "Action": ["sts:GetCallerIdentity"],
      "Resource": "*"
    },
    {
      "Sid": "CloudFormationStacks",
      "Effect": "Allow",
      "Action": [
        "cloudformation:CreateStack",
        "cloudformation:UpdateStack",
        "cloudformation:DeleteStack",
        "cloudformation:DescribeStacks",
        "cloudformation:DescribeStackEvents",
        "cloudformation:DescribeStackResource",
        "cloudformation:DescribeStackResources",
        "cloudformation:ListStackResources",
        "cloudformation:ListStacks",
        "cloudformation:GetTemplate",
        "cloudformation:CreateChangeSet",
        "cloudformation:DescribeChangeSet",
        "cloudformation:ExecuteChangeSet",
        "cloudformation:DeleteChangeSet",
        "cloudformation:ListChangeSets"
      ],
      "Resource": [
        "arn:aws:cloudformation:*:<ACCOUNT_ID>:stack/*/*",
        "arn:aws:cloudformation:*:<ACCOUNT_ID>:changeSet/*"
      ]
    },
    {
      "Sid": "DeploymentBuckets",
      "Effect": "Allow",
      "Action": [
        "s3:CreateBucket",
        "s3:DeleteBucket",
        "s3:ListBucket",
        "s3:ListBucketVersions",
        "s3:GetBucketLocation",
        "s3:PutBucketPolicy",
        "s3:GetObject",
        "s3:PutObject",
        "s3:DeleteObject",
        "s3:DeleteObjectVersion"
      ],
      "Resource": [
        "arn:aws:s3:::*-deployments",
        "arn:aws:s3:::*-deployments/*"
      ]
    },
    {
      "Sid": "LambdaExecutionRoles",
      "Effect": "Allow",
      "Action": [
        "iam:CreateRole",
        "iam:DeleteRole",
        "iam:GetRole",
        "iam:UpdateRole",
        "iam:TagRole",
        "iam:UntagRole",
        "iam:PutRolePolicy",
        "iam:GetRolePolicy",
        "iam:DeleteRolePolicy",
        "iam:AttachRolePolicy",
        "iam:DetachRolePolicy",
        "iam:ListRolePolicies",
        "iam:ListAttachedRolePolicies"
      ],
      "Resource": "arn:aws:iam::<ACCOUNT_ID>:role/*-lambdaRole"
    },
    {
      "Sid": "PassLambdaRole",
      "Effect": "Allow",
      "Action": "iam:PassRole",
      "Resource": "arn:aws:iam::<ACCOUNT_ID>:role/*-lambdaRole",
      "Condition": {
        "StringEquals": { "iam:PassedToService": "lambda.amazonaws.com" }
      }
    },
    {
      "Sid": "Lambda",
      "Effect": "Allow",
      "Action": [
        "lambda:CreateFunction",
        "lambda:UpdateFunctionCode",
        "lambda:UpdateFunctionConfiguration",
        "lambda:GetFunction",
        "lambda:GetFunctionConfiguration",
        "lambda:ListFunctions",
        "lambda:DeleteFunction",
        "lambda:AddPermission",
        "lambda:RemovePermission",
        "lambda:GetPolicy",
        "lambda:TagResource",
        "lambda:UntagResource",
        "lambda:ListTags"
      ],
      "Resource": "arn:aws:lambda:*:<ACCOUNT_ID>:function:*"
    },
    {
      "Sid": "ApiGateway",
      "Effect": "Allow",
      "Action": [
        "apigateway:GET",
        "apigateway:POST",
        "apigateway:PUT",
        "apigateway:PATCH",
        "apigateway:DELETE"
      ],
      "Resource": [
        "arn:aws:apigateway:*::/restapis",
        "arn:aws:apigateway:*::/restapis/*"
      ]
    },
    {
      "Sid": "LambdaLogs",
      "Effect": "Allow",
      "Action": [
        "logs:CreateLogGroup",
        "logs:DeleteLogGroup",
        "logs:DescribeLogGroups",
        "logs:DescribeLogStreams",
        "logs:FilterLogEvents",
        "logs:GetLogEvents",
        "logs:PutRetentionPolicy",
        "logs:TagResource",
        "logs:UntagResource",
        "logs:ListTagsForResource"
      ],
      "Resource": "arn:aws:logs:*:<ACCOUNT_ID>:log-group:/aws/lambda/*"
    },
    {
      "Sid": "DynamoDBTables",
      "Effect": "Allow",
      "Action": [
        "dynamodb:CreateTable",
        "dynamodb:DeleteTable",
        "dynamodb:UpdateTable",
        "dynamodb:DescribeTable",
        "dynamodb:DescribeTimeToLive",
        "dynamodb:UpdateTimeToLive",
        "dynamodb:ListTables",
        "dynamodb:TagResource",
        "dynamodb:UntagResource",
        "dynamodb:ListTagsOfResource"
      ],
      "Resource": "arn:aws:dynamodb:*:<ACCOUNT_ID>:table/*"
    }
  ]
}
```

The policy is region-agnostic — each environment picks its region in `config/serverless-{env}.yaml` (`aws.region`).

### 2. Create the IAM User

**IAM → Users → Create user**.

- **User name**: e.g. `serverless-deployer`
- Skip console access — programmatic only.
- **Permissions** → "Attach policies directly" → select `serverless-deploy`.
- Create user.

### 3. Generate Access Keys

Open the new user → **Security credentials → Create access key**.

- **Use case**: Command Line Interface (CLI).
- Copy the **Access key ID** and **Secret access key** — the secret is shown only once.

### 4. Configure the Local Profile

Add the credentials to `~/.aws/credentials` under the profile name set in `aws.profile` of each `config/serverless-{env}.yaml` (default: `default`):

```ini
[default]
aws_access_key_id = AKIA...
aws_secret_access_key = ...
```

### 5. Verify

```sh
aws sts get-caller-identity
```

Should print the deployer user's ARN.

## Configuration

Place environment-specific config in `config/serverless-{env}.yaml` (e.g. `config/serverless-dev.yaml`). The [`config`](https://www.npmjs.com/package/config) package resolves the file using `NODE_ENV=serverless` and `NODE_APP_INSTANCE={env}`, which the CLI sets before loading config.

A typical service only sets the AWS region and credentials profile:

```yaml
# config/serverless-dev.yaml
aws:
  region: us-east-1
  profile: default
```

Everything else is derived from `package.json` or falls back to defaults.

### Optional settings

| Key | Default | Purpose |
| --- | --- | --- |
| `aws.region` | `us-east-1` | AWS region to deploy to |
| `aws.profile` | — | Credentials profile; ignored in CI (`GITHUB_ACTIONS` env var) |
| `serverless.service` | package name + major version | Base name for the stack and function, e.g. `kravc-service-v1` for `@kravc/service@1.x` |
| `serverless.timeout` | `6` | Lambda timeout in seconds |
| `serverless.memorySize` | `1024` | Lambda memory in MB |
| `serverless.logRetentionInDays` | — (kept forever) | Days CloudWatch keeps the logs of the function, one of the values CloudWatch accepts, such as `30` |
| `serverless.environment` | — | Additional Lambda environment variables |
| `serverless.iamRoleStatements` | — | Additional IAM statements for the Lambda role |
| `dynamodb.name` | package name | Grants the function access to table `{name}-{env}` |
| `dynamodb.actions` | `Query`, `Scan`, `GetItem`, `PutItem`, `UpdateItem`, `DeleteItem` | DynamoDB actions granted on the table |

Notes:

- The `dynamodb` section does not create a table — it only adds IAM statements granting the Lambda function access to `{name}-{env}` and its indexes. Declare it when the service uses DynamoDB.
- `serverless.environment` entries are merged over the built-in Lambda variables `NODE_PATH=./`, `NODE_ENV=serverless`, `NODE_APP_INSTANCE={env}`.

Example with optional settings:

```yaml
serverless:
  timeout: 30
  environment:
    SOME_KEY: some-value
  iamRoleStatements:
    - Effect: Allow
      Action:
        - s3:GetObject
        - s3:PutObject
      Resource: arn:aws:s3:::my-bucket/*

dynamodb:
  name: my-table
```

## Commands

```sh
npx sls deploy [ENV]    # build, package, and deploy to environment (default: dev)
npx sls delete [ENV]    # empty deployment bucket and delete stack
npx sls info   [ENV]    # show stack status and outputs
npx sls logs   [ENV]    # tail Lambda logs from CloudWatch
npx sls build  [ENV]    # generate template.yaml and .deployment locally
```

`ENV` is one of `dev` (default), `stg`, or `prd`.

## What `deploy` does

1. **Build** — runs `bun run build` (when `bun.lock` exists) or `npm run build`.
2. **Package** — copies the project to a temp directory, installs production dependencies only (`bun install --production` or `npm prune --omit=dev`), and zips `.composer/`, `build/`, `config/`, `index.js`, `package.json`, the lockfile, and `node_modules/` (excluding `@types` and `typescript`).
3. **Upload** — ensures the versioned deployment bucket `{service}-{env}-{region}-deployments` exists and uploads the zip.
4. **Deploy** — creates and executes a CloudFormation change set for stack `{service}-{env}`, creating or updating it as needed.

## Generated stack

The template provisions:

- `ApiFunction` — Lambda function `{service}-{env}` (runtime `nodejs24.x`, handler `index.handler`)
- `LambdaRole` — IAM execution role `{service}-{env}-{region}-lambdaRole` with logging, invocation, DynamoDB, and custom statements
- `ApiLogGroup` — CloudWatch log group `/aws/lambda/{service}-{env}`
- `RestApi` — API Gateway REST API (EDGE) with a request validator, `GET /`, and `GET`/`POST`/`PATCH`/`DELETE`/`OPTIONS` methods on `/{operationId}`, deployed to stage `{env}`

Stack outputs: `ApiEndpoint`, `FunctionName`, `FunctionArn` — shown by `npx sls info`.

## Build artifacts

`build` and `deploy` write artifacts into `.serverless/` in the project root:

- `.serverless/template.yaml` — generated CloudFormation template
- `.serverless/.deployment` — deployment metadata (stack name, region, profile; `build` only)
- `.serverless/{service}-{env}-{timestamp}.zip` — deployment package (`deploy` only)

Add `.serverless/` to `.gitignore`:

```
.serverless/
```

## License

ISC

---

Revision: September 4, 2026<br/>
By: Oleksandr Kravets (@alexkravets)
