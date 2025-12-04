import type { Request, Response, NextFunction } from 'express';
import sanitize from '@src/utils/sanitizer';

const target = ['body', 'params', 'headers', 'query'] as const;

const sanitizerMiddleware = (req: Request, res: Response, next: NextFunction) => {
  target.forEach((key) => {
    if (key === 'body' && typeof req['body'] === 'undefined') {
      req.body = {};
    }
    req[key] && sanitize(req[key] ?? {});
  });
  next();
};

export default sanitizerMiddleware;
