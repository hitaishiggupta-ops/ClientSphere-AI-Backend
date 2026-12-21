const { ZodError } = require('zod');

/**
 * Zod request validation middleware.
 * Pass any combination of { body, query, params } Zod schemas.
 */
function validate(schemas = {}) {
  return (req, res, next) => {
    try {
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }
      if (schemas.query) {
        req.query = schemas.query.parse(req.query);
      }
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      return next();
    } catch (err) {
      if (err instanceof ZodError) {
        const details = err.errors.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        }));
        return res.status(400).json({
          success: false,
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details,
        });
      }
      return next(err);
    }
  };
}

module.exports = { validate };
