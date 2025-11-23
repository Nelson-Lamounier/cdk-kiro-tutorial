import * as ecr from "aws-cdk-lib/aws-ecr";
import { RemovalPolicy } from "aws-cdk-lib";
import { Construct } from "constructs";

export interface EcrConstructProps {
  repositoryName: string;
  imageTagMutability?: ecr.TagMutability;
  lifecycleRules?: number;
}

export class EcrConstruct extends Construct {
  public readonly repository: ecr.Repository;

  constructor(scope: Construct, id: string, props: EcrConstructProps) {
    super(scope, id);

    this.repository = new ecr.Repository(this, "Repository", {
      repositoryName: props.repositoryName,
      imageTagMutability: props.imageTagMutability || ecr.TagMutability.MUTABLE,
      removalPolicy: RemovalPolicy.DESTROY,
      emptyOnDelete: true,
      imageScanOnPush: true,
    });

    // Add lifecycle rule to keep only recent images
    this.repository.addLifecycleRule({
      maxImageCount: props.lifecycleRules || 5,
      description: "Keep only recent images",
    });
  }
}
