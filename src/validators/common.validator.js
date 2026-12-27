import { body } from "express-validator";

export const emailValidation = body("email")
  .isString()
  .withMessage("email must be a string")
  .bail()
  .trim()
  .isEmail()
  .withMessage("email must be a valid email address")
  .bail()
  .toLowerCase();
