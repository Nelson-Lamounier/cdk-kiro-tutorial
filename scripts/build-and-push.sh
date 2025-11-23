#!/bin/bash
set -e

# Configuration
REGION=${AWS_REGION:-us-east-1}
REPOSITORY_NAME="nodejs-app"
IMAGE_TAG=${1:-latest}

echo "Building and pushing Docker image..."
echo "Region: $REGION"
echo "Repository: $REPOSITORY_NAME"
echo "Tag: $IMAGE_TAG"

# Get AWS account ID
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
REPOSITORY_URI="$ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/$REPOSITORY_NAME"

echo "Repository URI: $REPOSITORY_URI"

# Login to ECR
echo "Logging in to ECR..."
aws ecr get-login-password --region $REGION | docker login --username AWS --password-stdin $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com

# Build Docker image for ARM64
echo "Building Docker image for ARM64..."
cd app
docker buildx build --platform linux/arm64 -t $REPOSITORY_URI:$IMAGE_TAG .

# Push to ECR
echo "Pushing image to ECR..."
docker push $REPOSITORY_URI:$IMAGE_TAG

echo "✅ Image pushed successfully!"
echo "Image: $REPOSITORY_URI:$IMAGE_TAG"
