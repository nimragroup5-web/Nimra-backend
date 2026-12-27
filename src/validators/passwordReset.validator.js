import { body } from "express-validator";
import { emailValidation } from "./common.validator.js";

export const validateForgotPassword = [emailValidation];

export const validateVerifyResetOtp = [
  emailValidation,
  body("otp")
    .isString()
    .withMessage("otp must be a string")
    .bail()
    .matches(/^\d{6}$/)
    .withMessage("otp must contain exactly 6 digits"),
];

export const validateResetPassword = [
  emailValidation,
  body("reset_token")
    .isString()
    .withMessage("reset_token must be a string")
    .bail()
    .matches(/^[a-f0-9]{64}$/i)
    .withMessage("reset_token is invalid"),
  body("new_password")
    .isString()
    .withMessage("new_password must be a string")
    .bail()
    .isLength({ min: 6 })
    .withMessage("new_password must be at least 6 characters long"),
  body("confirm_password")
    .isString()
    .withMessage("confirm_password must be a string")
    .bail()
    .custom((value, { req }) => value === req.body?.new_password)
    .withMessage("confirm_password must match new_password"),
];
