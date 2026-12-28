import mongoose from 'mongoose';

const visitSchema = new mongoose.Schema(
  {
    cafeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Cafe',
      required: true,
      index: true,
    },
    cardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Card',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['stamp', 'redeem'],
      required: true,
    },
    staffName: {
      type: String,
      trim: true,
      maxlength: 60,
      default: 'Staff',
    },
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
      default: null,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

visitSchema.index({ cafeId: 1, type: 1 });

export default mongoose.model('Visit', visitSchema);
