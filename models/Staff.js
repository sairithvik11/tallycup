import mongoose from 'mongoose';

const staffSchema = new mongoose.Schema(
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
      minlength: 2,
      maxlength: 60,
    },
    username: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
      match: /^[a-z0-9._-]+$/,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

staffSchema.index({ cafeId: 1, username: 1 }, { unique: true });

staffSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: String(this._id),
    cafeId: String(this.cafeId),
    name: this.name,
    username: this.username,
    active: this.active,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('Staff', staffSchema);
