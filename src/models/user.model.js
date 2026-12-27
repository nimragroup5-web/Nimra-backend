import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const addressSchema = new mongoose.Schema(
  {
    street: { type: String, trim: true, default: "" },
    city: { type: String, trim: true, default: "" },
    state: { type: String, trim: true, default: "" },
    postal_code: { type: String, trim: true, default: "" },
    country: { type: String, trim: true, default: "" },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    full_name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, minlength: 6, select: false },
    phone_number: {
      type: String,
      trim: true,
      default: "",
    },
    address: { type: addressSchema, default: () => ({}) },
    employee_id: { type: String, trim: true, default: "" },
    designation: { type: String, trim: true, default: "" },
    branch: { type: String, trim: true, default: "" },
    department: { type: String, trim: true, default: "" },
    experience: { type: Number, min: 0, default: 0 },
    role: {
      type: String,
      enum: ["employee", "admin", "client"],
      required: true,
    },
    token_version: { type: Number, default: 0, min: 0, select: false },
    is_email_verified: { type: Boolean, default: false },
    is_approved: { 
      type: String,
      enum: ['pending', 'approved', 'rejected'], 
      default: 'pending' 
    },
  },
  { timestamps: true },
);

userSchema.pre("save", async function hashPassword() {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = function comparePassword(plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.methods.toJSON = function toJSON() {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

export const User = mongoose.model("User", userSchema);
