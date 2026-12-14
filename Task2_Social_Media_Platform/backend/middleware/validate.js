const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

function handleValidation(req, _res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) {
    return next();
  }

  const formatted = errors.array().map((err) => ({
    field: err.path || err.param,
    message: err.msg
  }));

  return next(new AppError(formatted[0].message, 400, formatted));
}

function validateObjectId(paramName = 'id') {
  return (req, _res, next) => {
    const value = req.params[paramName];
    if (!mongoose.Types.ObjectId.isValid(value)) {
      return next(new AppError(`Invalid ${paramName} parameter`, 400));
    }
    return next();
  };
}

module.exports = {
  handleValidation,
  validateObjectId
};
