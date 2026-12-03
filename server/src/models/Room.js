import mongoose from 'mongoose';

const roomMemberSchema = new mongoose.Schema(
  {
    memberId: { type: String, required: true },
    displayName: { type: String, required: true, trim: true },
    snapshotShareId: { type: String, required: true },
    consentAccepted: { type: Boolean, required: true, default: true },
    memberToken: { type: String, required: true, select: false },
    tier2Stats: { type: mongoose.Schema.Types.Mixed, default: null },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const roomSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 60,
  },
  code: {
    type: String,
    required: true,
    unique: true,
    index: true,
    uppercase: true,
    minlength: 6,
    maxlength: 6,
  },
  hostToken: {
    type: String,
    required: true,
    select: false,
  },
  members: {
    type: [roomMemberSchema],
    default: [],
    validate: {
      validator: (arr) => arr.length <= 10,
      message: 'A room can have at most 10 members.',
    },
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export const Room = mongoose.model('Room', roomSchema);
