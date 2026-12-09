import type { FastifyRequest } from 'fastify';
import { config } from './config.js';

type ValidationIssue = { code: string; path: readonly PropertyKey[] };

export function logValidationFailure(request: FastifyRequest, issues: readonly ValidationIssue[]) {
  if (config.NODE_ENV !== 'development') return;
  request.log.info({
    route: request.routeOptions.url,
    issues: issues.map(({ code, path }) => ({ code, path: path.map(String) })),
  }, 'request validation failed');
}
