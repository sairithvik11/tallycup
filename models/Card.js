import mongoose from 'mongoose';

const cardSchema = new mongoose.Schema(
  {
    cafeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Cafe',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      match: /^\d{10}$/,
    },
    cardToken: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    stamps: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalVisits: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalRewards: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastStampedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// One card per phone number per cafe
cardSchema.index({ cafeId: 1, phone: 1 }, { unique: true });

export default mongoose.model('Card', cardSchema);
