// Mongoose schemas — used when MONGODB_URI is set (real MongoDB mode).
// In demo mode the same document shapes are stored in a JSON file store
// (see src/store/). IDs are UUID strings in both modes so the API is identical.
const mongoose = require('mongoose');

const opts = { timestamps: true, versionKey: false };

const userSchema = new mongoose.Schema({
  _id: String,
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['student', 'admin'], default: 'student' },
  college: { type: String, default: '' },
  bio: { type: String, default: '' },
  interests: { type: String, default: '' },
  avatar: { type: String, default: '' },
}, opts);

const skillSchema = new mongoose.Schema({
  _id: String,
  userId: { type: String, required: true, index: true },
  name: { type: String, required: true, trim: true },
  category: { type: String, required: true },
  type: { type: String, enum: ['teach', 'learn'], required: true },
  proficiency: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced', 'Expert'], default: 'Intermediate' },
  description: { type: String, default: '' },
}, opts);

const requestSchema = new mongoose.Schema({
  _id: String,
  senderId: { type: String, required: true, index: true },
  receiverId: { type: String, required: true, index: true },
  offeredSkill: { type: String, required: true },
  requestedSkill: { type: String, required: true },
  message: { type: String, default: '' },
  status: { type: String, enum: ['pending', 'accepted', 'rejected', 'cancelled'], default: 'pending' },
  seedTag: { type: String, default: '' },
}, opts);

const sessionSchema = new mongoose.Schema({
  _id: String,
  requestId: { type: String, required: true, index: true },
  participantIds: [{ type: String }],
  title: { type: String, default: '' },
  date: { type: String, required: true },   // yyyy-mm-dd
  time: { type: String, required: true },   // hh:mm
  durationMinutes: { type: Number, default: 60 },
  mode: { type: String, enum: ['online', 'offline'], default: 'online' },
  meetingLink: { type: String, default: '' }, // video room for online sessions
  location: { type: String, default: '' },    // meeting place for offline sessions
  status: { type: String, enum: ['upcoming', 'completed', 'cancelled'], default: 'upcoming' },
  createdBy: { type: String, required: true },
}, opts);

const reviewSchema = new mongoose.Schema({
  _id: String,
  requestId: { type: String, required: true, index: true },
  reviewerId: { type: String, required: true },
  revieweeId: { type: String, required: true, index: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, default: '' },
}, opts);

// Chat messages belong to an accepted exchange request (the conversation).
const messageSchema = new mongoose.Schema({
  _id: String,
  requestId: { type: String, required: true, index: true },
  senderId: { type: String, required: true, index: true },
  receiverId: { type: String, required: true, index: true },
  text: { type: String, required: true },
  readAt: { type: String, default: null },
}, opts);

const notificationSchema = new mongoose.Schema({
  _id: String,
  userId: { type: String, required: true, index: true },
  type: { type: String, default: 'info' },
  message: { type: String, required: true },
  isRead: { type: Boolean, default: false },
}, opts);

module.exports = {
  User: mongoose.models.User || mongoose.model('User', userSchema),
  Skill: mongoose.models.Skill || mongoose.model('Skill', skillSchema),
  ExchangeRequest: mongoose.models.ExchangeRequest || mongoose.model('ExchangeRequest', requestSchema),
  Session: mongoose.models.Session || mongoose.model('Session', sessionSchema),
  Review: mongoose.models.Review || mongoose.model('Review', reviewSchema),
  Notification: mongoose.models.Notification || mongoose.model('Notification', notificationSchema),
  Message: mongoose.models.Message || mongoose.model('Message', messageSchema),
};
