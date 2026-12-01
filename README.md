# Talent Graph monorepo

This repository is the company-level monorepo for Talent Graph, a sports talent
identity and scouting platform.

## Repository layout

- `apps/web/` contains the Vite web client for the Talent Graph experience.
- `apps/api/` contains the API service layer for the platform.
- `packages/domain/` contains framework-independent business logic.
- `packages/contracts/` owns API Zod schemas and the generated OpenAPI spec.
- `packages/api-client/` contains the generated typed API client.
- `lib/` contains supporting workspace packages such as messaging and database.
- `scripts/` contains repo utilities and maintenance tasks.

The root workspace manifest defines the monorepo boundaries and shared package
catalog. Keep product code in `apps/web/` and `apps/api/`, reusable business logic in
`packages/`, and supporting packages in `lib/`.

## Useful commands

```sh
npm install
npm run typecheck:libs
npm run typecheck --workspace=apps/web
npm run typecheck --workspace=apps/api
npm run test:domain
npm run test:contracts
npm run codegen:api
npm run dev --workspace=apps/web
npm run dev --workspace=apps/api
```
