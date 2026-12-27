import { body } from "express-validator";
import { emailValidation } from "./common.validator.js";

export const validateSendEmailVerificationOtp = [emailValidation];

export const validateVerifyEmailOtp = [
  emailValidation,
  body("otp")
    .isString()
    .withMessage("otp must be a string")
    .bail()
    .matches(/^\d{6}$/)
    .withMessage("otp must contain exactly 6 digits"),
];
