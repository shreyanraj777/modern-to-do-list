// models/Notification.js - Mongoose Schema for persistent task deadline reminders and in-app notifications
import mongoose from 'mongoose';

// Schema definition for notification records triggered by scheduled task deadline reminders.
const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: true,
      index: true,
    },
    taskTitle: {
      type: String,
      required: true,
      trim: true,
    },
    deadline: {
      type: Date,
      required: true,
    },
    reminderMinutes: {
      type: Number,
      required: true,
      enum: [15, 30],
    },
    message: {
      type: String,
      required: true,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    scheduledFor: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Helper transform function to format MongoDB document JSON output.
const transformDocumentJson = (doc, ret) => {
  ret.id = ret._id.toString();
  return ret;
};

notificationSchema.set('toJSON', {
  virtuals: true,
  transform: transformDocumentJson,
});

// Exports the Notification model for database operations.
const Notification = mongoose.model('Notification', notificationSchema);

export default Notification;

