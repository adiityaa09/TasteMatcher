import mongoose from 'mongoose';

const revealMemberSchema = new mongoose.Schema(
  {
    memberId: { type: String, required: true },
    displayName: { type: String, required: true },
    snapshotShareId: { type: String, required: true },
  },
  { _id: false }
);

const revealSchema = new mongoose.Schema({
  revealId: {
    type: String,
    required: true,
    unique: true,
    index: true,
    minlength: 8,
    maxlength: 8,
  },
  roomCode: {
    type: String,
    required: true,
    index: true,
    uppercase: true,
  },
  pairKey: {
    type: String,
    required: true,
    index: true,
  },
  memberA: { type: revealMemberSchema, required: true },
  memberB: { type: revealMemberSchema, required: true },
  metrics: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
  },
  aiStory: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
  allowSharingByA: {
    type: Boolean,
    default: false,
  },
  allowSharingByB: {
    type: Boolean,
    default: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export const Reveal = mongoose.model('Reveal', revealSchema);
