# Frontend production release

The production site is hosted in a private, versioned S3 bucket behind CloudFront.

## Release

1. Release the matching backend commit first and wait for its smoke checks to pass.
2. Merge an approved frontend pull request into `main` after the `validate` check passes.
3. Open **Actions → frontend-production → Run workflow** and select `main`.
4. The workflow resolves production endpoints from CloudFormation, validates the deployed AppSync schema, builds with `VITE_DEPLOY_ENV=production`, uploads immutable assets, invalidates CloudFront, and runs browser-independent smoke checks.

## Rollback

Revert the faulty pull request, merge the revert into `main`, and run the production workflow again. Production S3 object versioning is enabled, and hashed assets remain available for clients that loaded the previous HTML shell.

Production deployments are manual and permitted only from `main`.
