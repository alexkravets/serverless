/**
 * @file Builds the CloudFormation template for a `@kravc/dos` service.
 */

import { type Config } from './getConfig';
import {
  DEFAULT_ENV,
  DEFAULT_TABLE,
  DEFAULT_SERVICE,
  DEFAULT_NODE_ENV,
  DEFAULT_MEMORY,
  DEFAULT_RUNTIME,
  DEFAULT_TIMEOUT
} from './constants';

const DEFAULT_DYNAMO_ACTIONS = [
  'dynamodb:Query',
  'dynamodb:Scan',
  'dynamodb:GetItem',
  'dynamodb:PutItem',
  'dynamodb:UpdateItem',
  'dynamodb:DeleteItem',
];

/**
 * Builds the CloudFormation template for a `@kravc/dos` service.
 */
function build(config: Config): Record<string, unknown> {
  const env = process.env.NODE_APP_INSTANCE || DEFAULT_ENV;
  const nodeEnv = process.env.NODE_ENV || DEFAULT_NODE_ENV;

  const aws = config.aws ?? {};
  const serverless = config.serverless ?? {};

  const serviceName = serverless.service ?? DEFAULT_SERVICE;
  const functionName = `${serviceName}-${env}`;

  const region = aws.region;

  const timeout = serverless.timeout ?? DEFAULT_TIMEOUT;
  const memorySize = serverless.memorySize ?? DEFAULT_MEMORY;

  /* NOTE: Without a retention, CloudWatch keeps the logs forever. */
  const logGroupProperties: Record<string, unknown> = { LogGroupName: `/aws/lambda/${functionName}` };
  const hasLogRetention = serverless.logRetentionInDays !== undefined;

  if (hasLogRetention) {
    logGroupProperties.RetentionInDays = serverless.logRetentionInDays;
  }

  /* NOTE: IAM statements */
  const iamStatements: object[] = [
    {
      Effect: 'Allow',
      Action: [
        'logs:CreateLogGroup',
        'logs:CreateLogStream',
        'logs:TagResource',
        'logs:PutLogEvents'
      ],
      Resource: [
        `arn:aws:logs:*:*:log-group:/aws/lambda/${functionName}`,
        `arn:aws:logs:*:*:log-group:/aws/lambda/${functionName}:*`,
      ],
    },
    {
      Resource: '*',
      Effect: 'Allow',
      Action: [
        'lambda:InvokeFunction',
        'lambda:InvokeAsync',
        'lambda:Invoke'
      ],
    },
  ];

  /* NOTE: DynamoDB table */
  if (config.dynamodb) {
    const tableName = `${config.dynamodb.name ?? DEFAULT_TABLE}-${env}`;

    const actions = config.dynamodb.actions ?? DEFAULT_DYNAMO_ACTIONS;

    const tableArn = region
      ? `arn:aws:dynamodb:${region}:*:table/${tableName}`
      : { 'Fn::Sub': `arn:aws:dynamodb:\${AWS::Region}:*:table/${tableName}` };

    const tableIndexArn = region
      ? `arn:aws:dynamodb:${region}:*:table/${tableName}/*`
      : { 'Fn::Sub': `arn:aws:dynamodb:\${AWS::Region}:*:table/${tableName}/*` };

    iamStatements.push({
      Effect: 'Allow',
      Action: actions,
      Resource: [ tableArn, tableIndexArn ]
    });
  }

  if (serverless.iamRoleStatements) {
    iamStatements.push(...serverless.iamRoleStatements);
  }

  /* NOTE: Lambda environment */
  const environment: Record<string, string> = {
    NODE_PATH: './',
    NODE_ENV: nodeEnv,
    NODE_APP_INSTANCE: env,
    ...(serverless.environment ?? {}),
  };

  const GATEWAY_METHODS = [
    'GET',
    'POST',
    'PATCH',
    'DELETE',
    'OPTIONS'
  ];

  const integrationUri = { 'Fn::Sub': 'arn:aws:apigateway:${AWS::Region}:lambda:path/2015-03-31/functions/${ApiFunction.Arn}/invocations' };

  const operationMethods: Record<string, object> = {};

  for (const method of GATEWAY_METHODS) {
    const methodTitle = method.charAt(0) + method.slice(1).toLowerCase();
    const id = `Operation${methodTitle}Method`;

    operationMethods[id] = {
      Type: 'AWS::ApiGateway::Method',
      Properties: {
        HttpMethod: method,
        AuthorizationType: 'NONE',
        RestApiId: { Ref: 'RestApi' },
        ResourceId: { Ref: 'OperationResource' },
        RequestValidatorId: { Ref: 'ApiGatewayRequestValidator' },
        RequestParameters: { 'method.request.path.operationId': true },
        Integration: {
          Type: 'AWS_PROXY',
          Uri: integrationUri,
          IntegrationHttpMethod: 'POST',
        },
      },
    };
  }

  const deploymentDependsOn = [
    'RootGetMethod',
    ...Object.keys(operationMethods),
  ];

  const template: Record<string, unknown> = {
    AWSTemplateFormatVersion: '2010-09-09',
    Description: `${serviceName} (${env})`,

    Outputs: {
      FunctionName: {
        Value: functionName,
        Description: 'Lambda function name',
      },
      FunctionArn: {
        Description: 'Lambda function ARN',
        Value: { 'Fn::GetAtt': ['ApiFunction', 'Arn'] },
      },
      ApiEndpoint: {
        Description: 'API Gateway endpoint URL',
        Value: { 'Fn::Sub': `https://\${RestApi}.execute-api.\${AWS::Region}.amazonaws.com/${env}/` },
      },
    },

    Resources: {
      ApiLogGroup: {
        Type: 'AWS::Logs::LogGroup',
        Properties: logGroupProperties,
      },

      RestApi: {
        Type: 'AWS::ApiGateway::RestApi',
        Properties: {
          Name: `${serviceName}-${env}`,
          EndpointConfiguration: { Types: ['EDGE'] },
        },
      },

      OperationResource: {
        Type: 'AWS::ApiGateway::Resource',
        Properties: {
          PathPart: '{operationId}',
          RestApiId: { Ref: 'RestApi' },
          ParentId: { 'Fn::GetAtt': ['RestApi', 'RootResourceId'] },
        },
      },

      ApiGatewayRequestValidator: {
        Type: 'AWS::ApiGateway::RequestValidator',
        Properties: {
          ValidateRequestBody: true,
          RestApiId: { Ref: 'RestApi' },
          ValidateRequestParameters: true,
          Name: `${serviceName}-${env} | Validate request body and querystring parameters`,
        },
      },

      RootGetMethod: {
        Type: 'AWS::ApiGateway::Method',
        Properties: {
          HttpMethod: 'GET',
          AuthorizationType: 'NONE',
          RestApiId: { Ref: 'RestApi' },
          ResourceId: { 'Fn::GetAtt': ['RestApi', 'RootResourceId'] },
          Integration: {
            Type: 'AWS_PROXY',
            Uri: integrationUri,
            IntegrationHttpMethod: 'POST',
          },
        },
      },

      ApiFunction: {
        DependsOn: 'ApiLogGroup',
        Type: 'AWS::Lambda::Function',
        Properties: {
          Timeout: timeout,
          MemorySize: memorySize,
          Handler: 'index.handler',
          Runtime: DEFAULT_RUNTIME,
          FunctionName: functionName,
          Environment: { Variables: environment },
          Role: { 'Fn::GetAtt': ['LambdaRole', 'Arn'] },
          Code: {
            S3Key: 'function.zip',
            S3Bucket: 'DEPLOYMENT_BUCKET_PLACEHOLDER',
          },
        },
      },

      LambdaRole: {
        Type: 'AWS::IAM::Role',
        Properties: {
          RoleName: { 'Fn::Sub': `${serviceName}-${env}-\${AWS::Region}-lambdaRole` },
          Policies: [{
            PolicyName: `${serviceName}-${env}-lambda`,
            PolicyDocument: {
              Version: '2012-10-17',
              Statement: iamStatements,
            },
          }],
          AssumeRolePolicyDocument: {
            Version: '2012-10-17',
            Statement: [{
              Effect: 'Allow',
              Action: 'sts:AssumeRole',
              Principal: { Service: 'lambda.amazonaws.com' },
            }],
          },
        },
      },

      ...operationMethods,

      ApiDeployment: {
        DependsOn: deploymentDependsOn,
        Type: 'AWS::ApiGateway::Deployment',
        Properties: { RestApiId: { Ref: 'RestApi' } },
      },

      ApiStage: {
        Type: 'AWS::ApiGateway::Stage',
        Properties: {
          StageName: env,
          RestApiId: { Ref: 'RestApi' },
          DeploymentId: { Ref: 'ApiDeployment' },
        },
      },

      ApiGatewayPermission: {
        Type: 'AWS::Lambda::Permission',
        Properties: {
          Action: 'lambda:InvokeFunction',
          Principal: 'apigateway.amazonaws.com',
          FunctionName: { 'Fn::GetAtt': ['ApiFunction', 'Arn'] },
          SourceArn: { 'Fn::Sub': 'arn:aws:execute-api:${AWS::Region}:${AWS::AccountId}:${RestApi}/*/*' },
        },
      },
    },
  };

  if (serverless.custom) {
    template.custom = serverless.custom;
  }

  return template;
}

export default build;
