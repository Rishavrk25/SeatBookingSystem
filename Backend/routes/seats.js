const express = require('express');
const router = express.Router();
const { getAvailability } = require('../controllers/seatController');
const { protect } = require('../middleware/auth');

// GET /api/seats/availability?date=YYYY-MM-DD
router.get('/availability', protect, getAvailability);

module.exports = router;
