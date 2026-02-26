const mongoose = require('mongoose');

const seatSchema = new mongoose.Schema(
  {
    seatNumber: {
      type: Number,
      required: true,
      unique: true,
      min: 1,
      max: 50,
    },
    type: {
      type: String,
      enum: ['regular', 'buffer'],
      required: true,
      // Seats 1-40: regular, Seats 41-50: buffer
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Seat', seatSchema);
