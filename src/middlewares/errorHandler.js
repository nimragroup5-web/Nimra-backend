export const errorHandler = (err, _req, res, _next) => {
  const status = err.status || err.statusCode || 500;

  res.status(status).json({
    message: err.message || 'Internal server error',
  });
};
