#!/bin/bash
set -e

echo "🚀 Deploying Containerized App Stack..."

# Build TypeScript
echo "Building CDK app..."
yarn build

# Bootstrap CDK (if needed)
echo "Checking CDK bootstrap..."
yarn cdk bootstrap

# Deploy stack
echo "Deploying stack..."
yarn cdk deploy --require-approval never

echo "✅ Deployment complete!"
echo ""
echo "Next steps:"
echo "1. Build and push your Docker image: ./scripts/build-and-push.sh"
echo "2. Connect to instance via SSM: aws ssm start-session --target <instance-id>"
echo "3. Check logs: aws logs tail /aws/ec2/containerized-app --follow"
