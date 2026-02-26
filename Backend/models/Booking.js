const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    seatId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Seat',
      required: true,
    },
    date: {
      type: Date,
      required: true,
    },
    bookingType: {
      type: String,
      enum: ['regular', 'floater'],
      required: true,
    },
    status: {
      type: String,
      enum: ['booked', 'cancelled'],
      default: 'booked',
    },
    cancelledAt: {
      type: Date,
    },
    // Tracks if seat was originally regular but freed up as buffer
    convertedToBuffer: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Partial unique index: one ACTIVE booking per user per day.
// Using partialFilterExpression so cancelled bookings are excluded —
// this allows a user to re-book after cancellation.
bookingSchema.index(
  { userId: 1, date: 1 },
  { unique: true, partialFilterExpression: { status: 'booked' } }
);

// Index for fast date-based queries
bookingSchema.index({ date: 1, status: 1 });

// Index for admin stats
bookingSchema.index({ date: 1, bookingType: 1, status: 1 });

module.exports = mongoose.model('Booking', bookingSchema);
