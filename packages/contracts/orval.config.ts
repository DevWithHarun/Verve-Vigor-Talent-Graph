import { defineConfig, InputTransformerFn } from 'orval';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(packageRoot, '..', '..');
const apiClientSrc = path.resolve(root, 'packages', 'api-client', 'src');

const titleTransformer: InputTransformerFn = (config) => {
  config.info ??= {};
  config.info.title = 'Api';
  return config;
};

export default defineConfig({
  'api-client': {
    input: {
      target: path.resolve(packageRoot, 'openapi.yaml'),
      override: { transformer: titleTransformer },
    },
    output: {
      workspace: apiClientSrc,
      target: 'generated',
      client: 'react-query',
      mode: 'split',
      baseUrl: '/api',
      clean: true,
      prettier: true,
      override: {
        query: { version: 5 },
        fetch: { includeHttpResponseReturnType: false },
        mutator: {
          path: path.resolve(apiClientSrc, 'custom-fetch.ts'),
          name: 'customFetch',
        },
      },
    },
  },
});
