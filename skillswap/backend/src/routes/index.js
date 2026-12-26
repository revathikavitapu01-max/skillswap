const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { auth, requireRole } = require('../middleware/auth');
const { requireFields, asyncHandler } = require('../middleware/validate');
const authC = require('../controllers/authController');
const skillC = require('../controllers/skillController');
const requestC = require('../controllers/requestController');
const sessionC = require('../controllers/sessionController');
const reviewC = require('../controllers/reviewController');
const miscC = require('../controllers/miscController');
const messageC = require('../controllers/messageController');

const router = express.Router();

// Profile picture upload (multer + fs) — images only, max 2 MB.
const uploadDir = path.join(__dirname, '..', '..', 'uploads');
try { fs.mkdirSync(uploadDir, { recursive: true }); } catch (err) {
  // Hosts like Render have an ephemeral disk; uploads work while the
  // instance lives but may not survive a redeploy. Never crash boot.
  console.warn('[uploads] could not create uploads folder:', err.message);
}
const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => cb(null, `${req.user._id}-${Date.now()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/^image\/(png|jpe?g|gif|webp)$/.test(file.mimetype)) return cb(null, true);
    const err = new Error('Only image files (PNG, JPG, GIF or WebP) can be uploaded');
    err.status = 400;
    return cb(err);
  },
});

// ---- Auth & profile ----
router.post('/auth/register', requireFields(['name', 'email', 'password']), asyncHandler(authC.register));
router.post('/auth/login', requireFields(['email', 'password']), asyncHandler(authC.login));
router.get('/auth/me', auth, asyncHandler(authC.me));
router.put('/profile', auth, asyncHandler(authC.updateProfile));
router.post('/profile/avatar', auth, upload.single('avatar'), asyncHandler(authC.uploadAvatar));
router.get('/users/:id', auth, asyncHandler(authC.publicProfile));

// ---- Skills, search, matching ----
router.post('/skills', auth, requireFields(['name', 'category', 'type']), asyncHandler(skillC.createSkill));
router.get('/skills/mine', auth, asyncHandler(skillC.mySkills));
router.put('/skills/:id', auth, asyncHandler(skillC.updateSkill));
router.delete('/skills/:id', auth, asyncHandler(skillC.deleteSkill));
router.get('/explore', auth, asyncHandler(skillC.searchSkills));
router.get('/matches', auth, asyncHandler(skillC.matches));

// ---- Exchange requests ----
router.post('/requests', auth, requireFields(['receiverId', 'offeredSkill', 'requestedSkill']), asyncHandler(requestC.createRequest));
router.get('/requests', auth, asyncHandler(requestC.listRequests));
router.patch('/requests/:id/status', auth, requireFields(['status']), asyncHandler(requestC.updateRequestStatus));

// ---- Sessions ----
router.post('/sessions', auth, requireFields(['requestId', 'date', 'time']), asyncHandler(sessionC.createSession));
router.get('/sessions', auth, asyncHandler(sessionC.listSessions));
router.patch('/sessions/:id/status', auth, requireFields(['status']), asyncHandler(sessionC.updateSessionStatus));

// ---- Messages (chat between accepted exchange partners) ----
router.get('/messages/conversations', auth, asyncHandler(messageC.listConversations));
router.get('/messages/:requestId', auth, asyncHandler(messageC.getMessages));
router.post('/messages/:requestId', auth, requireFields(['text']), asyncHandler(messageC.sendMessage));

// ---- Reviews ----
router.post('/reviews', auth, requireFields(['requestId', 'rating']), asyncHandler(reviewC.createReview));
router.get('/reviews/mine', auth, asyncHandler(reviewC.myReviews));

// ---- Notifications ----
router.get('/notifications', auth, asyncHandler(miscC.listNotifications));
router.patch('/notifications/read-all', auth, asyncHandler(miscC.markAllRead));
router.patch('/notifications/:id/read', auth, asyncHandler(miscC.markOneRead));

// ---- Admin (role-protected) ----
router.get('/admin/stats', auth, requireRole('admin'), asyncHandler(miscC.adminStats));
router.get('/admin/users', auth, requireRole('admin'), asyncHandler(miscC.adminUsers));
router.get('/admin/skills', auth, requireRole('admin'), asyncHandler(miscC.adminSkills));
router.delete('/admin/users/:id', auth, requireRole('admin'), asyncHandler(miscC.adminDeleteUser));
router.get('/admin/activity', auth, requireRole('admin'), asyncHandler(miscC.adminActivity));
router.get('/admin/activity.csv', auth, requireRole('admin'), asyncHandler(miscC.activityCsv));

module.exports = router;
