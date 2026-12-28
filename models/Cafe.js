import mongoose from 'mongoose';

const cafeSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    rewardText: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    stampsNeeded: {
      type: Number,
      required: true,
      min: 3,
      max: 20,
    },
    pinHash: {
      type: String,
      required: true,
      select: false,
    },
  },
  { timestamps: true }
);

cafeSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: String(this._id),
    email: this.email,
    name: this.name,
    slug: this.slug,
    rewardText: this.rewardText,
    stampsNeeded: this.stampsNeeded,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('Cafe', cafeSchema);
