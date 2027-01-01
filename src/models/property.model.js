import mongoose from 'mongoose';

const plotBookingSchema = new mongoose.Schema(
  {
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', default: null },
    buyer_full_name: { type: String, required: true, trim: true },
    buyer_phone: { type: String, required: true, trim: true },
    buyer_email: { type: String, trim: true, lowercase: true, default: '' },
    billing_address: { type: String, trim: true, default: '' },
    discount: { type: Number, min: 0, default: 0 },
    advance_paid: { type: Number, min: 0, default: 0 },
    next_due_date: { type: Date, default: null },
    payment_mode: {
      type: String,
      enum: ['cash', 'bank_transfer', 'cheque', 'upi', 'other'],
      required: true,
    },
    receipt_reference: { type: String, trim: true, default: '' },
    booked_at: { type: Date, default: Date.now },
    booked_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { _id: false }
);

const propertySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, trim: true },
    rera_id: { type: String, required: true, unique: true, trim: true },
    city: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    amenities: { type: [String], default: [] },
    description: { type: String, trim: true, default: '' },
    rate: { type: Number, required: true, min: 0 },
    comm_percent: { type: Number, required: true, min: 0, max: 100 },
  },
  { timestamps: true }
);

const FACING = [
  'east',
  'west',
  'north',
  'south',
  'north-east',
  'north-west',
  'south-east',
  'south-west',
];

const plotSchema = new mongoose.Schema(
  {
    plot_number: { type: String, required: true, trim: true },
    area: { type: Number, required: true, min: 0 },
    rate: { type: Number, required: true, min: 0 },
    comm_percent: { type: Number, required: true, min: 0, max: 100 },
    dimension: { type: String, required: true, trim: true },
    road_width: { type: Number, required: true, min: 0 },
    facing: { type: String, required: true, enum: FACING },
    price: { type: Number, required: true, min: 0 },
    is_corner_plot: { type: Boolean, default: false },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true },
    booking_status: {
      type: String,
      enum: ['available', 'locked', 'booked', 'sold'],
      default: 'available',
    },
    locked_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      select: false,
    },
    locked_at: { type: Date, default: null },
    lock_expires_at: { type: Date, default: null },
    booking: { type: plotBookingSchema, default: null },
    latitude: { type: Number },
    longitude: { type: Number },
  },
  { timestamps: true }
);

plotSchema.index({ property: 1, plot_number: 1 }, { unique: true });
plotSchema.index({ booking_status: 1, lock_expires_at: 1 });

export const Property = mongoose.model('Property', propertySchema);
export const Plot = mongoose.model('Plot', plotSchema);
