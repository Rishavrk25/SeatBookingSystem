const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 6,
      select: false,
    },
    squad: {
      type: Number,
      required: [true, 'Squad number is required'],
      min: 1,
      max: 10,
    },
    batch: {
      type: Number,
      required: [true, 'Batch is required'],
      enum: [1, 2],
      // Batch 1: squads 1-5 (Mon/Tue/Wed), Batch 2: squads 6-10 (Thu/Fri)
    },
    role: {
      type: String,
      enum: ['employee', 'admin'],
      default: 'employee',
    },
  },
  { timestamps: true }
);

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Auto-assign batch based on squad
userSchema.pre('validate', function (next) {
  if (this.squad && !this.batch) {
    this.batch = this.squad <= 5 ? 1 : 2;
  }
  next();
});

module.exports = mongoose.model('User', userSchema);
