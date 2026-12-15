// GET /api/v1/check?domain=
import { createDataset } from '../../../src/lib/dataset.js';
import { createCheckHandler } from '../../../src/lib/handlers.js';
import { preflightResponse } from '../../../src/lib/http.js';
import { META, HIGH, MEDIUM, OURS, ALLOWLIST, PUBLIC_SUFFIXES } from '../../../src/generated/dataset.mjs';

const dataset = createDataset({ META, HIGH, MEDIUM, OURS, ALLOWLIST, PUBLIC_SUFFIXES });

export const onRequestGet = createCheckHandler(dataset);
export const onRequestOptions = () => preflightResponse();
