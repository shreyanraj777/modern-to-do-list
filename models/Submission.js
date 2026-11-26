// models/Submission.js - Mongoose Schema for DeptFlow assignment submissions, attempts history, and feedback
import mongoose from 'mongoose';

// Schema definition for individual submission attempt history records.
const submissionAttemptSchema = new mongoose.Schema(
  {
    attemptNumber: {
      type: Number,
      required: true,
    },
    submissionText: {
      type: String,
      required: true,
      trim: true,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    professorComments: {
      type: String,
      default: '',
      trim: true,
    },
    academicMarks: {
      type: Number,
      default: null,
    },
    status: {
      type: String,
      enum: ['submitted', 'revision_requested', 'approved_by_professor', 'approved_by_hod'],
      default: 'submitted',
    },
    hodRemarks: {
      type: String,
      default: '',
    },
    hodReviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    _id: false,
  }
);

// Schema definition for DeptFlow student submissions with professor review and HOD approval.
const submissionSchema = new mongoose.Schema(
  {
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
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    studentName: {
      type: String,
      required: true,
      trim: true,
    },
    studentEmail: {
      type: String,
      required: true,
      trim: true,
    },
    professorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
      default: null,
    },
    professorName: {
      type: String,
      default: '',
      trim: true,
    },
    currentAttempt: {
      type: Number,
      default: 1,
    },
    status: {
      type: String,
      enum: ['submitted', 'revision_requested', 'approved_by_professor', 'approved_by_hod'],
      default: 'submitted',
      index: true,
    },
    submissionText: {
      type: String,
      required: true,
      trim: true,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
    professorComments: {
      type: String,
      default: '',
      trim: true,
    },
    academicMarks: {
      type: Number,
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    hodApproved: {
      type: Boolean,
      default: false,
    },
    hodApprovedAt: {
      type: Date,
      default: null,
    },
    hodRemarks: {
      type: String,
      default: '',
      trim: true,
    },
    attempts: {
      type: [submissionAttemptSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Helper transform function to format Submission document JSON output.
const transformDocumentJson = (doc, ret) => {
  ret.id = ret._id.toString();
  return ret;
};

submissionSchema.set('toJSON', {
  virtuals: true,
  transform: transformDocumentJson,
});

// Exports the Submission model for database operations.
const Submission = mongoose.model('Submission', submissionSchema);

export default Submission;
