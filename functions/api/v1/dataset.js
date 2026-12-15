// GET /api/v1/dataset
import { createDataset } from '../../../src/lib/dataset.js';
import { createDatasetHandler } from '../../../src/lib/handlers.js';
import { preflightResponse } from '../../../src/lib/http.js';
import { META, HIGH, MEDIUM, OURS, ALLOWLIST, PUBLIC_SUFFIXES } from '../../../src/generated/dataset.mjs';

const dataset = createDataset({ META, HIGH, MEDIUM, OURS, ALLOWLIST, PUBLIC_SUFFIXES });

export const onRequestGet = createDatasetHandler(dataset);
export const onRequestOptions = () => preflightResponse();
