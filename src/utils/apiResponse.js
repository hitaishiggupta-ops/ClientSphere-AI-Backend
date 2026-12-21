function success(res, data = null, message = 'Success', statusCode = 200, meta = null) {
  const body = {
    success: true,
    message,
    data,
  };
  if (meta) body.meta = meta;
  return res.status(statusCode).json(body);
}

function created(res, data = null, message = 'Resource created successfully') {
  return success(res, data, message, 201);
}

function paginated(res, items, total, { page = 1, limit = 20 } = {}, message = 'Success') {
  const totalPages = Math.ceil(total / limit) || 1;
  return success(res, items, message, 200, {
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  });
}

function error(res, message = 'Error', statusCode = 500, code = 'INTERNAL_ERROR', details = null) {
  const body = {
    success: false,
    code,
    message,
  };
  if (details) body.details = details;
  return res.status(statusCode).json(body);
}

module.exports = {
  success,
  created,
  paginated,
  error,
};
