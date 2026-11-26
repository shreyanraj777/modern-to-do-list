// models/Task.js - Mongoose Schema for Task/Assignment items with deadlines, priorities, scoring, and department assignment ownership
import mongoose from 'mongoose';

// Schema definition for Task/Assignment documents storing details, deadlines, scoring, and professor assignment details.
const taskSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
      default: null,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
      default: null,
    },
    maxMarks: {
      type: Number,
      default: 100,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High'],
      default: 'Medium',
    },
    deadline: {
      type: Date,
      default: null,
    },
    completed: {
      type: Boolean,
      default: false,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    completedOnTime: {
      type: Boolean,
      default: null,
    },
    pointsAwarded: {
      type: Number,
      default: 0,
    },
    reminderScheduledAt: {
      type: Date,
      default: null,
      index: true,
    },
    reminderMinutes: {
      type: Number,
      default: null,
    },
    reminderSent: {
      type: Boolean,
      default: false,
      index: true,
    },
    reminderSentAt: {
      type: Date,
      default: null,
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

taskSchema.set('toJSON', {
  virtuals: true,
  transform: transformDocumentJson,
});

// Exports the Task model for database operations.
const Task = mongoose.model('Task', taskSchema);

export default Task;
