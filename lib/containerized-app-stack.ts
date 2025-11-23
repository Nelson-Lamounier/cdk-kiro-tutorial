import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import { NetworkConstruct } from "./constructs/network-construct";
import { EcrConstruct } from "./constructs/ecr-construct";
import { Ec2Construct } from "./constructs/ec2-construct";

export interface ContainerizedAppStackProps extends cdk.StackProps {
  repositoryName: string;
  imageTag?: string;
}

export class ContainerizedAppStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: ContainerizedAppStackProps) {
    super(scope, id, props);

    // Network infrastructure
    const network = new NetworkConstruct(this, "Network", {
      cidr: "10.0.0.0/16",
      maxAzs: 2,
    });

    // ECR repository
    const ecr = new EcrConstruct(this, "Ecr", {
      repositoryName: props.repositoryName,
    });

    // EC2 instance with container
    const ec2 = new Ec2Construct(this, "Ec2", {
      vpc: network.vpc,
      securityGroup: network.securityGroup,
      repository: ecr.repository,
      imageTag: props.imageTag,
    });

    // Outputs
    new cdk.CfnOutput(this, "RepositoryUri", {
      value: ecr.repository.repositoryUri,
      description: "ECR Repository URI",
    });

    new cdk.CfnOutput(this, "InstanceId", {
      value: ec2.instance.instanceId,
      description: "EC2 Instance ID",
    });

    new cdk.CfnOutput(this, "InstancePublicIp", {
      value: ec2.instance.instancePublicIp,
      description: "EC2 Instance Public IP",
    });

    new cdk.CfnOutput(this, "LogGroupName", {
      value: ec2.logGroup.logGroupName,
      description: "CloudWatch Log Group Name",
    });

    new cdk.CfnOutput(this, "SsmConnectCommand", {
      value: `aws ssm start-session --target ${ec2.instance.instanceId}`,
      description: "SSM Session Manager connect command",
    });
  }
}
