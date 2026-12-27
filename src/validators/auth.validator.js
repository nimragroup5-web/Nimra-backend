import { body } from "express-validator";
import { emailValidation } from "./common.validator.js";

export const validateSignup = [
  body("full_name")
    .isString()
    .withMessage("full_name must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("full_name cannot be empty"),
  body(["first_name", "last_name"])
    .not()
    .exists()
    .withMessage("Use full_name; first_name and last_name are not accepted"),
  emailValidation,
  body("email_verification_token")
    .isString()
    .withMessage("email_verification_token must be a string")
    .bail()
    .matches(/^[a-f0-9]{64}$/i)
    .withMessage("Verify your email before registering"),
  body("password")
    .isString()
    .withMessage("password must be a string")
    .bail()
    .isLength({ min: 6 })
    .withMessage("password must be at least 6 characters long"),
  body("role")
    .isIn(["employee", "admin", "client"])
    .withMessage("role must be employee, admin, or client"),
  body("phone_number")
    .optional()
    .isString()
    .withMessage("phone_number must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("phone_number cannot be empty"),
  body("address")
    .optional()
    .isObject()
    .withMessage("address must be an object"),
  ...["street", "city", "state", "postal_code", "country"].map((field) =>
    body(`address.${field}`)
      .optional()
      .isString()
      .withMessage(`address.${field} must be a string`)
      .bail()
      .trim(),
  ),
  ...["employee_id", "designation", "branch", "department"].map((field) =>
    body(field)
      .optional()
      .isString()
      .withMessage(`${field} must be a string`)
      .bail()
      .trim(),
  ),
  body("experience")
    .optional()
    .isFloat({ min: 0 })
    .withMessage("experience must be a number greater than or equal to 0")
    .bail()
    .toFloat(),
];

export const validateLogin = [
  emailValidation,
  body("password")
    .isString()
    .withMessage("password must be a string")
    .bail()
    .notEmpty()
    .withMessage("password is required"),
];
