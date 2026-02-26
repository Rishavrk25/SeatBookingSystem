const Booking = require('../models/Booking');
const Seat = require('../models/Seat');

/**
 * Normalize any date input to UTC midnight.
 * "2026-02-26" → 2026-02-26T00:00:00.000Z (always UTC, never local midnight)
 */
const toUTC = (dateInput) => {
  const str = typeof dateInput === 'string'
    ? dateInput.split('T')[0]
    : dateInput.toISOString().split('T')[0];
  return new Date(str + 'T00:00:00.000Z');
};

const nextUTC = (utcDate) => new Date(utcDate.getTime() + 86_400_000); // +24 h

// @desc    Book a seat
// @route   POST /api/bookings
// @access  Private
const bookSeat = async (req, res) => {
  const { date, bookingType } = req.body;
  const userId = req.user._id;

  try {
    const targetDate = toUTC(date);
    const nextDay = nextUTC(targetDate);

    // 1. Check if user already has a booking that day
    const existingBooking = await Booking.findOne({
      userId,
      date: { $gte: targetDate, $lt: nextDay },
      status: 'booked',
    });

    if (existingBooking) {
      return res.status(400).json({
        success: false,
        message: 'You already have a seat booked for this date',
      });
    }

    // 2. Check total daily capacity (50 seats max)
    const totalBookingsToday = await Booking.countDocuments({
      date: { $gte: targetDate, $lt: nextDay },
      status: 'booked',
    });

    if (totalBookingsToday >= 50) {
      return res.status(400).json({
        success: false,
        message: 'Daily capacity of 50 seats is fully booked for this date',
      });
    }

    // 3. Find an available seat of the correct type
    const seatType = bookingType === 'floater' ? 'buffer' : 'regular';

    const bookedSeatIds = await Booking.find({
      date: { $gte: targetDate, $lt: nextDay },
      status: 'booked',
    }).distinct('seatId');

    const allSeatsOfType = await Seat.find({ type: seatType, isActive: true });
    const availableSeat = allSeatsOfType.find(
      (seat) => !bookedSeatIds.some((id) => id.toString() === seat._id.toString())
    );

    if (!availableSeat) {
      return res.status(400).json({
        success: false,
        message: `No ${seatType} seats available for this date`,
      });
    }

    // 4. Create booking (always store UTC midnight)
    const booking = await Booking.create({
      userId,
      seatId: availableSeat._id,
      date: targetDate,
      bookingType,
      status: 'booked',
    });

    await booking.populate([
      { path: 'userId', select: 'name email squad batch' },
      { path: 'seatId', select: 'seatNumber type' },
    ]);

    res.status(201).json({
      success: true,
      message: 'Seat booked successfully',
      booking: {
        id: booking._id,
        date: booking.date,
        bookingType: booking.bookingType,
        status: booking.status,
        seat: {
          seatNumber: booking.seatId.seatNumber,
          type: booking.seatId.type,
        },
        user: {
          name: booking.userId.name,
          squad: booking.userId.squad,
        },
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'You already have a booking for this date',
      });
    }
    console.error('Book seat error:', error);
    res.status(500).json({ success: false, message: 'Error creating booking' });
  }
};

// @desc    Cancel a booking
// @route   DELETE /api/bookings/:id
// @access  Private
const cancelSeat = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id).populate('seatId');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (
      booking.userId.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({ success: false, message: 'Not authorized to cancel this booking' });
    }

    if (booking.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'Booking is already cancelled' });
    }

    booking.status = 'cancelled';
    booking.cancelledAt = new Date();

    if (booking.bookingType === 'regular') {
      booking.convertedToBuffer = true;
    }

    await booking.save();

    res.json({
      success: true,
      message: 'Booking cancelled successfully. The seat is now available as a buffer slot.',
      booking: {
        id: booking._id,
        date: booking.date,
        status: booking.status,
        seatNumber: booking.seatId?.seatNumber,
      },
    });
  } catch (error) {
    console.error('Cancel seat error:', error);
    res.status(500).json({ success: false, message: 'Error cancelling booking' });
  }
};

// @desc    Get current user's upcoming bookings (today and future)
// @route   GET /api/bookings/upcoming
// @access  Private
const getMyUpcoming = async (req, res) => {
  try {
    // Use UTC midnight for today — never setHours() which shifts to local time
    const today = toUTC(new Date().toISOString().split('T')[0]);

    const bookings = await Booking.find({
      userId: req.user._id,
      date: { $gte: today },
      status: 'booked',
    })
      .populate('seatId', 'seatNumber type')
      .sort({ date: 1 })
      .limit(30);

    res.json({
      success: true,
      count: bookings.length,
      bookings: bookings.map((b) => ({
        id: b._id,
        date: b.date,
        bookingType: b.bookingType,
        status: b.status,
        seat: {
          seatNumber: b.seatId?.seatNumber,
          type: b.seatId?.type,
        },
        createdAt: b.createdAt,
      })),
    });
  } catch (error) {
    console.error('Get upcoming bookings error:', error);
    res.status(500).json({ success: false, message: 'Error fetching bookings' });
  }
};

// @desc    Get all bookings for current user (history)
// @route   GET /api/bookings/history
// @access  Private
const getMyHistory = async (req, res) => {
  try {
    const bookings = await Booking.find({ userId: req.user._id })
      .populate('seatId', 'seatNumber type')
      .sort({ date: -1 })
      .limit(50);

    res.json({
      success: true,
      count: bookings.length,
      bookings: bookings.map((b) => ({
        id: b._id,
        date: b.date,
        bookingType: b.bookingType,
        status: b.status,
        seat: {
          seatNumber: b.seatId?.seatNumber,
          type: b.seatId?.type,
        },
        createdAt: b.createdAt,
        cancelledAt: b.cancelledAt,
      })),
    });
  } catch (error) {
    console.error('Get booking history error:', error);
    res.status(500).json({ success: false, message: 'Error fetching bookings' });
  }
};

module.exports = { bookSeat, cancelSeat, getMyUpcoming, getMyHistory };
