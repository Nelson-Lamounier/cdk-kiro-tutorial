#!/usr/bin/env node
import "source-map-support/register";
import * as cdk from "aws-cdk-lib";
import { ContainerizedAppStack } from "../lib/containerized-app-stack";

const app = new cdk.App();

new ContainerizedAppStack(app, "ContainerizedAppStack", {
  repositoryName: "nodejs-app",
  imageTag: "latest",
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
  description:
    "Containerized Node.js application on EC2 with ARM64 architecture",
});

app.synth();
