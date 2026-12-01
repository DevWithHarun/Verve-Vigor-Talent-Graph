import { writeFile } from 'node:fs/promises';
import { stringify } from 'yaml';
import { createOpenApiDocument } from './openapi.js';

await writeFile(new URL('../openapi.yaml', import.meta.url), stringify(createOpenApiDocument()));
