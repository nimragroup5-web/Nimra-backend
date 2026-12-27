import mongoose from 'mongoose';

const meetingSchema = new mongoose.Schema(
  {
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    plot: { type: mongoose.Schema.Types.ObjectId, ref: 'Plot', required: true },
    meeting_time: { type: Date, required: true },
    location: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['pending', 'completed', 'cancelled'],
      default: 'pending',
    },
  },
  { timestamps: true }
);

export const Meeting = mongoose.model('Meeting', meetingSchema);
