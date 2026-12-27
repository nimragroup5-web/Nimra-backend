export const errorHandler = (err, _req, res, _next) => {
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({ message: err.message });
  }

  if (err.code === 11000) {
    return res.status(409).json({ message: 'Duplicate value', fields: err.keyValue });
  }

  const status = err.status || err.statusCode || 500;

  res.status(status).json({
    message: err.message || 'Internal server error',
  });
};
