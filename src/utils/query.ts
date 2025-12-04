import type { Request } from 'express';

/**
 * Build sql query based on express request query
 * @param req - Express Request
 * @param queryOptions - Record<string, any>
 * @returns Array of query
 */
export function useQueryBuilder(req: Request, queryOptions: Record<string, any>) {
  const queries = Object.keys(queryOptions).reduce((prev: string[], curr) => {
    if (Object.keys(req.query).indexOf(curr) !== -1) {
      prev.push(queryOptions[curr]);
    }

    return prev;
  }, []);

  return queries;
}
