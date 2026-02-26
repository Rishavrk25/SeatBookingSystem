const express = require('express');
const router = express.Router();
const {
  getStats,
  getBookingsPerDay,
  getAllBookingsForDate,
  getSquadStats,
} = require('../controllers/adminController');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/requireRole');

// All admin routes require auth + admin role
router.use(protect, requireRole('admin'));

// GET /api/admin/stats
router.get('/stats', getStats);

// GET /api/admin/bookings-per-day
router.get('/bookings-per-day', getBookingsPerDay);

// GET /api/admin/bookings?date=YYYY-MM-DD
router.get('/bookings', getAllBookingsForDate);

// GET /api/admin/squad-stats
router.get('/squad-stats', getSquadStats);

module.exports = router;
