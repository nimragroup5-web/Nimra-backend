import mongoose from 'mongoose';

export const LEAD_SOURCES = ['walkin', 'website', 'referral', 'broker', 'campaign'];
export const LEAD_STATUSES = [
  'new',
  'contacted',
  'site_visit',
  'negotiation',
  'converted',
  'registry',
  'lost',
];

const clientSchema = new mongoose.Schema(
  {
    customer_name: { type: String, required: true, trim: true },
    phone_number: { type: String, required: true, trim: true },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      validate: {
        validator: (value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
        message: 'email must be a valid email address',
      },
    },
    lead_source: { type: String, required: true, enum: LEAD_SOURCES },
    interested_properties: [
      { type: mongoose.Schema.Types.ObjectId, ref: 'Property' },
    ],
    preferred_plot_size: { type: String, trim: true, default: '' },
    min_budget: { type: Number, min: 0, default: null },
    max_budget: { type: Number, min: 0, default: null },
    initial_enquiry_notes: { type: String, trim: true, default: '' },
    lead_status: { type: String, enum: LEAD_STATUSES, default: 'new' },
    follow_up_remarks: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

clientSchema.index({ customer_name: 1 });
clientSchema.index({ phone_number: 1 });

export const Client = mongoose.model('Client', clientSchema);
