import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as iam from "aws-cdk-lib/aws-iam";
import * as ecr from "aws-cdk-lib/aws-ecr";
import * as logs from "aws-cdk-lib/aws-logs";
import { Construct } from "constructs";
import { RemovalPolicy } from "aws-cdk-lib";

export interface Ec2ConstructProps {
  vpc: ec2.IVpc;
  securityGroup: ec2.ISecurityGroup;
  repository: ecr.IRepository;
  instanceType?: ec2.InstanceType;
  imageTag?: string;
}

export class Ec2Construct extends Construct {
  public readonly instance: ec2.Instance;
  public readonly role: iam.Role;
  public readonly logGroup: logs.LogGroup;

  constructor(scope: Construct, id: string, props: Ec2ConstructProps) {
    super(scope, id);

    // CloudWatch Log Group
    this.logGroup = new logs.LogGroup(this, "LogGroup", {
      logGroupName: `/aws/ec2/containerized-app`,
      removalPolicy: RemovalPolicy.DESTROY,
      retention: logs.RetentionDays.ONE_WEEK,
    });

    // IAM Role for EC2 instance
    this.role = new iam.Role(this, "InstanceRole", {
      assumedBy: new iam.ServicePrincipal("ec2.amazonaws.com"),
      description: "Role for EC2 instance running containerized application",
    });

    // Add SSM permissions for Systems Manager access
    this.role.addManagedPolicy(
      iam.ManagedPolicy.fromAwsManagedPolicyName("AmazonSSMManagedInstanceCore")
    );

    // Add ECR permissions
    props.repository.grantPull(this.role);

    // Add CloudWatch Logs permissions
    this.role.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          "logs:CreateLogGroup",
          "logs:CreateLogStream",
          "logs:PutLogEvents",
          "logs:DescribeLogStreams",
        ],
        resources: [
          this.logGroup.logGroupArn,
          `${this.logGroup.logGroupArn}:*`,
        ],
      })
    );

    // User data script to install Docker, CloudWatch agent, and run container
    const userData = ec2.UserData.forLinux();
    userData.addCommands(
      "#!/bin/bash",
      "set -e",
      "",
      "# Update system",
      "yum update -y",
      "",
      "# Install Docker",
      "yum install -y docker",
      "systemctl start docker",
      "systemctl enable docker",
      "usermod -a -G docker ec2-user",
      "",
      "# Install CloudWatch agent",
      "wget https://s3.amazonaws.com/amazoncloudwatch-agent/amazon_linux/arm64/latest/amazon-cloudwatch-agent.rpm",
      "rpm -U ./amazon-cloudwatch-agent.rpm",
      "",
      "# Configure CloudWatch agent for Docker logs",
      "cat > /opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json << EOF",
      "{",
      '  "logs": {',
      '    "logs_collected": {',
      '      "files": {',
      '        "collect_list": [',
      "          {",
      `            "file_path": "/var/log/app.log",`,
      `            "log_group_name": "${this.logGroup.logGroupName}",`,
      '            "log_stream_name": "{instance_id}/app"',
      "          }",
      "        ]",
      "      }",
      "    }",
      "  }",
      "}",
      "EOF",
      "",
      "# Start CloudWatch agent",
      "/opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \\",
      "  -a fetch-config \\",
      "  -m ec2 \\",
      "  -s \\",
      "  -c file:/opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json",
      "",
      "# Get AWS region and account ID",
      "REGION=$(curl -s http://169.254.169.254/latest/meta-data/placement/region)",
      "ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)",
      "",
      "# Login to ECR",
      `aws ecr get-login-password --region $REGION | docker login --username AWS --password-stdin ${
        props.repository.repositoryUri.split("/")[0]
      }`,
      "",
      "# Pull and run container",
      `docker pull ${props.repository.repositoryUri}:${
        props.imageTag || "latest"
      }`,
      `docker run -d -p 3000:3000 --name app --log-driver json-file --log-opt max-size=10m --log-opt max-file=3 ${
        props.repository.repositoryUri
      }:${props.imageTag || "latest"} > /var/log/app.log 2>&1`,
      "",
      "# Setup log forwarding",
      "docker logs -f app >> /var/log/app.log 2>&1 &"
    );

    // Create EC2 instance with ARM64 architecture (t4g)
    this.instance = new ec2.Instance(this, "Instance", {
      vpc: props.vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PUBLIC,
      },
      securityGroup: props.securityGroup,
      instanceType:
        props.instanceType ||
        ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.MICRO),
      machineImage: ec2.MachineImage.latestAmazonLinux2023({
        cpuType: ec2.AmazonLinuxCpuType.ARM_64,
      }),
      role: this.role,
      userData,
      ssmSessionPermissions: true,
    });
  }
}
