const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const {
  bookSeat,
  cancelSeat,
  getMyUpcoming,
  getMyHistory,
} = require('../controllers/bookingController');
const { protect } = require('../middleware/auth');
const {
  preventWeekend,
  enforce2WeekLimit,
  enforceFloaterAfter3PM,
  enforceFloaterTomorrow,
  enforceBatchSchedule,
} = require('../middleware/bookingRules');

// POST /api/bookings — Book a seat
// Middleware chain: authenticate → validate → check rules → execute
router.post(
  '/',
  protect,
  [
    body('date').notEmpty().withMessage('Date is required').isISO8601().withMessage('Invalid date format (use YYYY-MM-DD)'),
    body('bookingType')
      .isIn(['regular', 'floater'])
      .withMessage('bookingType must be "regular" or "floater"'),
  ],
  preventWeekend,
  enforce2WeekLimit,
  enforceFloaterAfter3PM,
  enforceFloaterTomorrow,
  enforceBatchSchedule,
  bookSeat
);

// DELETE /api/bookings/:id — Cancel a booking
router.delete('/:id', protect, cancelSeat);

// GET /api/bookings/upcoming — My upcoming bookings
router.get('/upcoming', protect, getMyUpcoming);

// GET /api/bookings/history — My booking history
router.get('/history', protect, getMyHistory);

module.exports = router;
