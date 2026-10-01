import { buildASTSchema, findBreakingChanges, Kind, parse } from "graphql";

const awsScalars = [
  "AWSDate",
  "AWSTime",
  "AWSDateTime",
  "AWSTimestamp",
  "AWSEmail",
  "AWSJSON",
  "AWSURL",
  "AWSPhone",
  "AWSIPAddress",
];

export function appSyncSchema(source) {
  const document = parse(source);
  for (const value of awsScalars) {
    if (!document.definitions.some((definition) => definition.name?.value === value)) {
      document.definitions.push({
        kind: Kind.SCALAR_TYPE_DEFINITION,
        name: { kind: Kind.NAME, value },
      });
    }
  }
  // AppSync supplies AWS scalars and authorization directives at deployment time.
  return buildASTSchema(document, { assumeValidSDL: true });
}

export function missingContractFields(expectedSource, deployedSource) {
  return findBreakingChanges(appSyncSchema(expectedSource), appSyncSchema(deployedSource));
}
