import type { Request, RequestHandler } from 'express';
import { z, type ZodTypeAny } from 'zod';

type Schemas = {
  body?: ZodTypeAny;
  params?: ZodTypeAny;
  query?: ZodTypeAny;
};

/**
 * Parses and replaces request parts with validated data. Parsing strips any
 * extra properties, so callers cannot sneak in fields such as user_id or role.
 */
export function validate(schemas: Schemas): RequestHandler {
  return (req: Request, _res, next) => {
    try {
      if (schemas.body) req.body = schemas.body.parse(req.body);
      if (schemas.params) req.params = schemas.params.parse(req.params) as typeof req.params;
      if (schemas.query) {
        const parsed = schemas.query.parse(req.query);
        Object.defineProperty(req, 'query', { value: parsed, writable: true, configurable: true });
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

export const idParams = z.object({ id: z.string().uuid('Invalid id') });
