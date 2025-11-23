# Containerized Node.js Application on AWS EC2

AWS CDK project for deploying a containerized Node.js application on EC2 with ARM64 architecture (t4g instances) for cost optimization.

## Architecture

- **EC2**: t4g.micro instances (ARM64) for cost-effective compute
- **ECR**: Container registry for Docker images
- **VPC**: Public subnet only (no NAT Gateway to minimize costs)
- **SSM**: Systems Manager for secure access (no SSH keys required)
- **CloudWatch**: Centralized logging for application monitoring
- **Modular Constructs**: Reusable CDK constructs for network, ECR, and EC2

## Prerequisites

- Node.js 18+ and Yarn
- AWS CLI configured with appropriate credentials
- AWS CDK CLI: `npm install -g aws-cdk`
- Docker with buildx support for ARM64 builds

## Project Structure

```
.
├── bin/
│   └── app.ts                 # CDK app entry point
├── lib/
│   ├── constructs/
│   │   ├── network-construct.ts   # VPC and security groups
│   │   ├── ecr-construct.ts       # ECR repository
│   │   └── ec2-construct.ts       # EC2 instance with Docker
│   └── containerized-app-stack.ts # Main stack
├── app/
│   ├── index.js               # Node.js application
│   ├── package.json
│   └── Dockerfile             # ARM64 Docker image
└── scripts/
    ├── build-and-push.sh      # Build and push Docker image
    └── deploy.sh              # Deploy CDK stack
```

## Deployment Steps

### 1. Install Dependencies

```bash
yarn install
```

### 2. Deploy Infrastructure

```bash
# Option 1: Use the deployment script
./scripts/deploy.sh

# Option 2: Manual deployment
yarn build
yarn cdk bootstrap  # Only needed once per account/region
yarn cdk deploy
```

### 3. Build and Push Docker Image

```bash
# Build and push with 'latest' tag
./scripts/build-and-push.sh

# Build and push with custom tag
./scripts/build-and-push.sh v1.0.0
```

### 4. Access the Application

After deployment, the stack outputs will include:

- **InstancePublicIp**: Access your app at `http://<public-ip>:3000`
- **SsmConnectCommand**: Connect to instance via SSM
- **LogGroupName**: View logs in CloudWatch

## Accessing the EC2 Instance

### Via SSM Session Manager (Recommended)

```bash
# Get instance ID from stack outputs
aws ssm start-session --target <instance-id>
```

### View Application Logs

```bash
# Tail logs in real-time
aws logs tail /aws/ec2/containerized-app --follow

# View recent logs
aws logs tail /aws/ec2/containerized-app --since 1h
```

## Application Endpoints

- `GET /` - Main endpoint with system information
- `GET /health` - Health check endpoint

## Cost Optimization Features

1. **ARM64 Architecture**: t4g instances are ~20% cheaper than equivalent x86 instances
2. **No NAT Gateway**: Public subnet only saves ~$32/month per NAT Gateway
3. **No ECS**: Direct EC2 deployment avoids ECS service costs
4. **SSM Access**: No bastion host or VPN required
5. **ECR Lifecycle**: Automatically removes old images to reduce storage costs

## Customization

### Change Instance Type

Edit `lib/containerized-app-stack.ts`:

```typescript
const ec2 = new Ec2Construct(this, "Ec2", {
  // ... other props
  instanceType: ec2.InstanceType.of(
    ec2.InstanceClass.T4G,
    ec2.InstanceSize.SMALL // Change size here
  ),
});
```

### Modify Application Port

Update security group in `lib/constructs/network-construct.ts` and application port in `app/index.js`.

### Add Environment Variables

Modify the user data script in `lib/constructs/ec2-construct.ts` to pass environment variables to Docker:

```bash
docker run -d -p 3000:3000 -e NODE_ENV=production ...
```

## Cleanup

```bash
yarn cdk destroy
```

## Troubleshooting

### Container not starting

1. Check CloudWatch logs: `aws logs tail /aws/ec2/containerized-app --follow`
2. Connect via SSM and check Docker: `docker ps -a`
3. View Docker logs: `docker logs app`

### Cannot connect to application

1. Verify security group allows traffic on port 3000
2. Check instance is running: `aws ec2 describe-instances`
3. Verify Docker container is running: `docker ps`

### ECR authentication issues

```bash
# Re-authenticate to ECR
aws ecr get-login-password --region <region> | docker login --username AWS --password-stdin <account-id>.dkr.ecr.<region>.amazonaws.com
```

## License

MIT
