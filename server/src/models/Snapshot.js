import mongoose from 'mongoose';

const artistSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    image: { type: String, default: '' },
    genres: { type: [String], default: [] },
    popularity: { type: Number, default: 0 },
    timeRange: {
      type: String,
      enum: ['short_term', 'medium_term', 'long_term'],
      required: true,
    },
    rank: { type: Number, required: true },
  },
  { _id: false }
);

const trackSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    artistNames: { type: [String], default: [] },
    albumImage: { type: String, default: '' },
    releaseDate: { type: String, default: '' },
    timeRange: {
      type: String,
      enum: ['short_term', 'medium_term', 'long_term'],
      required: true,
    },
    rank: { type: Number, required: true },
  },
  { _id: false }
);

const genreSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    count: { type: Number, required: true },
  },
  { _id: false }
);

const snapshotSchema = new mongoose.Schema({
  shareId: {
    type: String,
    required: true,
    unique: true,
    index: true,
    minlength: 8,
    maxlength: 8,
  },
  displayName: {
    type: String,
    required: true,
    trim: true,
  },
  topArtists: {
    type: [artistSchema],
    default: [],
  },
  topTracks: {
    type: [trackSchema],
    default: [],
  },
  genres: {
    type: [genreSchema],
    default: [],
  },
  aiSummary: {
    type: {
      personality: { type: String, default: '' },
      roast: { type: String, default: '' },
    },
    default: null,
  },
  // Stored privately (never returned by default queries) for owner-only delete
  deleteToken: {
    type: String,
    required: true,
    select: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export const Snapshot = mongoose.model('Snapshot', snapshotSchema);
