// server.js - Node.js Express backend server with Email OTP Authentication, Task Management, and Smart Reminders
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import bcryptjs from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from './models/User.js';
import Task from './models/Task.js';
import Notification from './models/Notification.js';
import Submission from './models/Submission.js';
import { evaluateTaskOutcome, calculateStats } from './utils/taskHelpers.js';
import { createAndSendOtp, verifyOtpCode } from './utils/otpHelpers.js';
import { requireAuth } from './middleware/authMiddleware.js';
import { calculateReminderSchedule, startReminderScheduler } from './utils/reminderService.js';

dotenv.config();

const app = express();

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/todolist_pbl';
const JWT_SECRET = process.env.JWT_SECRET || 'modern_todo_pbl_super_secret_jwt_key_2026';

// Middleware configuration
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json());

// Seeds default demonstration tasks for newly registered and verified users.
const seedTasksForUser = async (userId) => {
  try {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const threeDaysLater = new Date(now);
    threeDaysLater.setDate(threeDaysLater.getDate() + 3);

    const reminderSchedule1 = calculateReminderSchedule(tomorrow, now);
    const reminderSchedule2 = calculateReminderSchedule(threeDaysLater, now);

    const welcomeTasks = [
      {
        userId: userId,
        title: 'Welcome to Modern To-Do!',
        description: 'Check out the interactive dashboard and real-time filters',
        priority: 'High',
        deadline: tomorrow,
        completed: false,
        reminderScheduledAt: reminderSchedule1.reminderScheduledAt,
        reminderMinutes: reminderSchedule1.reminderMinutes,
        reminderSent: false,
      },
      {
        userId: userId,
        title: 'Explore points and streaks',
        description: 'Complete tasks before deadline to earn +30 points and build your streak',
        priority: 'Medium',
        deadline: threeDaysLater,
        completed: false,
        reminderScheduledAt: reminderSchedule2.reminderScheduledAt,
        reminderMinutes: reminderSchedule2.reminderMinutes,
        reminderSent: false,
      },
    ];

    await Task.insertMany(welcomeTasks);
  } catch (seedError) {
    console.error('Error seeding initial tasks for user:', seedError);
  }
};

// Connects to MongoDB database using Mongoose.
const connectDatabase = async () => {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('MongoDB Connected Successfully to:', MONGO_URI);
  } catch (error) {
    console.error('MongoDB Connection Error:', error);
  }
};

// Root health-check endpoint.
app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Modern To-Do List MERN Backend with Email OTP Authentication and Reminders is running',
  });
});

// ==========================================
// AUTHENTICATION MODULE ENDPOINTS
// ==========================================

// Registers a new user account, stores password securely, and dispatches email verification OTP.
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, confirmPassword, role } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        error: 'Full name is required.',
      });
    }

    if (!email || !email.trim()) {
      return res.status(400).json({
        error: 'Email address is required.',
      });
    }

    if (!password) {
      return res.status(400).json({
        error: 'Password is required.',
      });
    }

    if (!confirmPassword) {
      return res.status(400).json({
        error: 'Please confirm your password.',
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return res.status(400).json({
        error: 'Please enter a valid email address.',
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        error: 'Passwords do not match.',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        error: 'Password must be at least 6 characters long.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser && existingUser.isVerified) {
      return res.status(400).json({
        error: 'An account with this email address already exists. Please log in.',
      });
    }

    const saltRounds = 10;
    const hashedPassword = await bcryptjs.hash(password, saltRounds);

    const validRoles = ['student', 'professor', 'hod'];
    const chosenRole = validRoles.includes(role) ? role : 'student';

    if (existingUser && !existingUser.isVerified) {
      existingUser.name = name.trim();
      existingUser.password = hashedPassword;
      existingUser.role = chosenRole;
      await existingUser.save();
    } else {
      const newUser = new User({
        name: name.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        role: chosenRole,
        isVerified: false,
      });
      await newUser.save();
    }

    await createAndSendOtp(normalizedEmail, 'registration');

    res.status(200).json({
      success: true,
      message: 'Verification code sent to your email. Please verify to activate your account.',
      email: normalizedEmail,
      purpose: 'registration',
    });
  } catch (error) {
    console.error('Registration error:', error);

    if (error.code === 'EMAIL_NOT_CONFIGURED') {
      return res.status(503).json({
        error: error.message,
        code: 'EMAIL_NOT_CONFIGURED',
      });
    }

    if (error.status === 429) {
      return res.status(429).json({
        error: error.message,
      });
    }

    res.status(500).json({
      error: 'Failed to complete registration. Please try again later.',
    });
  }
});

// Validates user credentials and sends login OTP to user's registered email.
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !email.trim()) {
      return res.status(400).json({
        error: 'Email address is required.',
      });
    }

    if (!password) {
      return res.status(400).json({
        error: 'Password is required.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({
      email: normalizedEmail,
    });

    if (!user) {
      return res.status(400).json({
        error: 'Invalid email or password.',
      });
    }

    const isMatch = await bcryptjs.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({
        error: 'Invalid email or password.',
      });
    }

    if (!user.isVerified) {
      return res.status(403).json({
        error: 'Your email address is not verified yet. Please register to complete verification.',
      });
    }

    await createAndSendOtp(normalizedEmail, 'login');

    res.status(200).json({
      success: true,
      message: 'Verification code sent to your email. Please enter it to complete login.',
      email: normalizedEmail,
      purpose: 'login',
    });
  } catch (error) {
    console.error('Login error:', error);

    if (error.code === 'EMAIL_NOT_CONFIGURED') {
      return res.status(503).json({
        error: error.message,
        code: 'EMAIL_NOT_CONFIGURED',
      });
    }

    if (error.status === 429) {
      return res.status(429).json({
        error: error.message,
      });
    }

    res.status(500).json({
      error: 'Failed to process login. Please try again later.',
    });
  }
});

// Verifies the 6-digit OTP code on the backend and establishes an authenticated session.
app.post('/api/auth/verify-otp', async (req, res) => {
  try {
    const { email, otp, purpose } = req.body;

    if (!email || !email.trim()) {
      return res.status(400).json({
        error: 'Email address is required.',
      });
    }

    if (!otp || !otp.trim()) {
      return res.status(400).json({
        error: 'Verification code is required.',
      });
    }

    if (!purpose || !['registration', 'login'].includes(purpose)) {
      return res.status(400).json({
        error: 'Invalid verification purpose.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const verification = await verifyOtpCode(normalizedEmail, otp, purpose);

    if (!verification.isValid) {
      return res.status(verification.status || 400).json({
        error: verification.error,
      });
    }

    const user = await User.findOne({
      email: normalizedEmail,
    });

    if (!user) {
      return res.status(404).json({
        error: 'User account not found.',
      });
    }

    if (purpose === 'registration') {
      user.isVerified = true;
      await user.save();

      const existingCount = await Task.countDocuments({
        userId: user._id,
      });
      if (existingCount === 0) {
        await seedTasksForUser(user._id);
      }
    }

    const token = jwt.sign(
      {
        userId: user._id,
        email: user.email,
      },
      JWT_SECRET,
      {
        expiresIn: '7d',
      }
    );

    const isProduction = process.env.NODE_ENV === 'production';
    res.cookie('authToken', token, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.status(200).json({
      success: true,
      message: 'Authentication successful.',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role || 'student',
      },
    });
  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({
      error: 'Failed to verify code. Please try again.',
    });
  }
});

// Resends a fresh OTP code respecting the 60-second cooldown policy.
app.post('/api/auth/resend-otp', async (req, res) => {
  try {
    const { email, purpose } = req.body;

    if (!email || !email.trim()) {
      return res.status(400).json({
        error: 'Email address is required.',
      });
    }

    if (!purpose || !['registration', 'login'].includes(purpose)) {
      return res.status(400).json({
        error: 'Invalid verification purpose.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({
      email: normalizedEmail,
    });

    if (!user) {
      return res.status(404).json({
        error: 'User account not found.',
      });
    }

    await createAndSendOtp(normalizedEmail, purpose);

    res.status(200).json({
      success: true,
      message: 'A fresh verification code has been sent to your email.',
    });
  } catch (error) {
    console.error('Resend OTP error:', error);

    if (error.code === 'EMAIL_NOT_CONFIGURED') {
      return res.status(503).json({
        error: error.message,
        code: 'EMAIL_NOT_CONFIGURED',
      });
    }

    if (error.status === 429) {
      return res.status(429).json({
        error: error.message,
      });
    }

    res.status(500).json({
      error: 'Failed to resend verification code. Please try again later.',
    });
  }
});

// Logs out the authenticated user by clearing the HTTP-only authentication cookie.
// Sends a password reset OTP to the user's registered and verified email address.
app.post('/api/auth/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        error: 'Email address is required.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({
      email: normalizedEmail,
    });

    if (!user) {
      return res.status(404).json({
        error: 'No account found with this email address.',
      });
    }

    if (!user.isVerified) {
      return res.status(400).json({
        error: 'This account is not yet verified. Please complete registration first.',
      });
    }

    await createAndSendOtp(normalizedEmail, 'password_reset');

    return res.status(200).json({
      success: true,
      email: normalizedEmail,
      message: 'A password reset code has been sent to your email.',
    });
  } catch (err) {
    if (err.code === 'EMAIL_NOT_CONFIGURED') {
      return res.status(503).json({
        error: 'Email service is not configured. Contact the administrator.',
        code: 'EMAIL_NOT_CONFIGURED',
      });
    }

    if (err.status === 429) {
      return res.status(429).json({
        error: err.message,
      });
    }

    console.error('Forgot password error:', err.message);
    return res.status(500).json({
      error: 'Failed to send reset code. Please try again.',
    });
  }
});

// Verifies OTP and updates the user's password with a new bcrypt-hashed one.
app.post('/api/auth/reset-password', async (req, res) => {
  try {
    const { email, otp, newPassword, confirmPassword } = req.body;

    if (!email || !otp || !newPassword || !confirmPassword) {
      return res.status(400).json({
        error: 'Email, verification code, new password, and confirm password are all required.',
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        error: 'Passwords do not match.',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        error: 'Password must be at least 6 characters long.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const otpResult = await verifyOtpCode(normalizedEmail, otp, 'password_reset');

    if (!otpResult.isValid) {
      return res.status(otpResult.status || 400).json({
        error: otpResult.error,
      });
    }

    const user = await User.findOne({
      email: normalizedEmail,
    });

    if (!user) {
      return res.status(404).json({
        error: 'User account not found.',
      });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password reset successfully. Please log in with your new password.',
    });
  } catch (err) {
    console.error('Reset password error:', err.message);
    return res.status(500).json({
      error: 'Failed to reset password. Please try again.',
    });
  }
});

app.post('/api/auth/logout', (req, res) => {
  const isProduction = process.env.NODE_ENV === 'production';
  res.clearCookie('authToken', {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
  });

  res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
});

// Retrieves the authenticated user profile information for session verification.
app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role || 'student',
    },
  });
});

// ==========================================
// USER-SPECIFIC TASK MANAGEMENT ENDPOINTS
// ==========================================

// Retrieves all tasks belonging to the authenticated user or assigned to the department.
app.get('/api/tasks', requireAuth, async (req, res) => {
  try {
    let taskFilter = {
      userId: req.userId,
    };

    if (req.user.role === 'student') {
      taskFilter = {
        $or: [
          { userId: req.userId },
          { assignedBy: { $ne: null } },
        ],
      };
    } else if (req.user.role === 'professor') {
      taskFilter = {
        $or: [
          { userId: req.userId },
          { assignedBy: req.userId },
        ],
      };
    } else if (req.user.role === 'hod') {
      taskFilter = {};
    }

    const tasks = await Task.find(taskFilter).sort({
      createdAt: -1,
    });

    // Helper function to update overdue status if incomplete task passed deadline.
    const checkAndSyncTask = async (task) => {
      const outcome = evaluateTaskOutcome(task);
      const isPointsDifferent = task.pointsAwarded !== outcome.pointsAwarded;
      const isOnTimeDifferent = task.completedOnTime !== outcome.completedOnTime;

      if (isPointsDifferent || isOnTimeDifferent) {
        task.pointsAwarded = outcome.pointsAwarded;
        task.completedOnTime = outcome.completedOnTime;
        await task.save();
      }
      return task;
    };

    const syncedTasks = await Promise.all(tasks.map(checkAndSyncTask));
    res.json(syncedTasks);
  } catch (error) {
    console.error('Error fetching tasks:', error);
    res.status(500).json({
      error: 'Failed to fetch tasks from database',
    });
  }
});

// Retrieves aggregated dashboard statistics (counts, points balance, and streak) for authenticated user.
app.get('/api/stats', requireAuth, async (req, res) => {
  try {
    const tasks = await Task.find({
      userId: req.userId,
    });
    const stats = calculateStats(tasks);
    res.json(stats);
  } catch (error) {
    console.error('Error calculating stats:', error);
    res.status(500).json({
      error: 'Failed to calculate stats',
    });
  }
});

// Creates a new task associated with the authenticated user ID and schedules deadline reminder.
app.post('/api/tasks', requireAuth, async (req, res) => {
  try {
    const { title, description, priority, deadline, maxMarks } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        error: 'Task title is required',
      });
    }

    let parsedDeadline = null;
    if (deadline) {
      parsedDeadline = new Date(deadline);
      if (isNaN(parsedDeadline.getTime())) {
        return res.status(400).json({
          error: 'Invalid deadline format',
        });
      }
    }

    const validPriorities = ['Low', 'Medium', 'High'];
    const chosenPriority = validPriorities.includes(priority) ? priority : 'Medium';

    const reminderSchedule = calculateReminderSchedule(parsedDeadline, new Date());

    const isFaculty = req.user.role === 'professor' || req.user.role === 'hod';
    const assignedByVal = isFaculty ? req.userId : null;
    const taskMaxMarks = maxMarks && Number(maxMarks) > 0 ? Number(maxMarks) : 100;

    const newTask = new Task({
      userId: req.userId,
      assignedBy: assignedByVal,
      maxMarks: taskMaxMarks,
      title: title.trim(),
      description: description ? description.trim() : '',
      priority: chosenPriority,
      deadline: parsedDeadline,
      completed: false,
      reminderScheduledAt: reminderSchedule.reminderScheduledAt,
      reminderMinutes: reminderSchedule.reminderMinutes,
      reminderSent: false,
    });

    const initialOutcome = evaluateTaskOutcome(newTask);
    newTask.pointsAwarded = initialOutcome.pointsAwarded;
    newTask.completedOnTime = initialOutcome.completedOnTime;

    const savedTask = await newTask.save();
    res.status(201).json(savedTask);
  } catch (error) {
    console.error('Error creating task:', error);
    res.status(500).json({
      error: 'Failed to create task',
    });
  }
});

// Updates an existing task belonging to the authenticated user and reschedules reminder if deadline changed.
app.put('/api/tasks/:id', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, priority, deadline } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        error: 'Task title is required',
      });
    }

    const task = await Task.findOne({
      _id: id,
      userId: req.userId,
    });

    if (!task) {
      return res.status(404).json({
        error: 'Task not found or access denied',
      });
    }

    let parsedDeadline = null;
    if (deadline) {
      parsedDeadline = new Date(deadline);
      if (isNaN(parsedDeadline.getTime())) {
        return res.status(400).json({
          error: 'Invalid deadline format',
        });
      }
    }

    const oldDeadlineStr = task.deadline ? task.deadline.toISOString() : null;
    const newDeadlineStr = parsedDeadline ? parsedDeadline.toISOString() : null;
    const deadlineChanged = oldDeadlineStr !== newDeadlineStr;

    task.title = title.trim();
    task.description = description !== undefined ? description.trim() : task.description;
    if (priority) {
      task.priority = priority;
    }
    task.deadline = parsedDeadline;

    // Reschedule reminder if deadline was changed.
    if (deadlineChanged) {
      const reminderSchedule = calculateReminderSchedule(parsedDeadline, new Date());
      task.reminderScheduledAt = reminderSchedule.reminderScheduledAt;
      task.reminderMinutes = reminderSchedule.reminderMinutes;
      task.reminderSent = false;
      task.reminderSentAt = null;
    }

    const updatedOutcome = evaluateTaskOutcome(task);
    task.pointsAwarded = updatedOutcome.pointsAwarded;
    task.completedOnTime = updatedOutcome.completedOnTime;

    const savedTask = await task.save();
    res.json(savedTask);
  } catch (error) {
    console.error('Error updating task:', error);
    res.status(500).json({
      error: 'Failed to update task',
    });
  }
});

// Toggles completion state of a task belonging to the authenticated user and recalculates points.
app.patch('/api/tasks/:id/toggle', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const task = await Task.findOne({
      _id: id,
      userId: req.userId,
    });

    if (!task) {
      return res.status(404).json({
        error: 'Task not found or access denied',
      });
    }

    const newCompleted = !task.completed;
    task.completed = newCompleted;

    if (newCompleted) {
      task.completedAt = new Date();
    } else {
      task.completedAt = null;
    }

    const outcome = evaluateTaskOutcome(task);
    task.completedOnTime = outcome.completedOnTime;
    task.pointsAwarded = outcome.pointsAwarded;

    const savedTask = await task.save();
    res.json(savedTask);
  } catch (error) {
    console.error('Error toggling task completion:', error);
    res.status(500).json({
      error: 'Failed to toggle task',
    });
  }
});

// Deletes a task by ID ensuring it belongs to the authenticated user and removes pending notifications.
app.delete('/api/tasks/:id', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const deletedTask = await Task.findOneAndDelete({
      _id: id,
      userId: req.userId,
    });

    if (!deletedTask) {
      return res.status(404).json({
        error: 'Task not found or access denied',
      });
    }

    // Clean up notifications associated with this deleted task.
    await Notification.deleteMany({
      taskId: id,
      userId: req.userId,
    });

    res.json({
      success: true,
      message: 'Task deleted successfully',
      id: id,
    });
  } catch (error) {
    console.error('Error deleting task:', error);
    res.status(500).json({
      error: 'Failed to delete task',
    });
  }
});

// ==========================================
// NOTIFICATIONS MANAGEMENT ENDPOINTS
// ==========================================

// Retrieves recent notifications and unread count for the authenticated user.
app.get('/api/notifications', requireAuth, async (req, res) => {
  try {
    const notifications = await Notification.find({
      userId: req.userId,
    })
      .sort({
        createdAt: -1,
      })
      .limit(50);

    const unreadCount = await Notification.countDocuments({
      userId: req.userId,
      isRead: false,
    });

    res.json({
      notifications: notifications,
      unreadCount: unreadCount,
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({
      error: 'Failed to fetch notifications',
    });
  }
});

// Marks a single notification as read for the authenticated user.
app.patch('/api/notifications/:id/read', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const notification = await Notification.findOneAndUpdate(
      {
        _id: id,
        userId: req.userId,
      },
      {
        isRead: true,
      },
      {
        new: true,
      }
    );

    if (!notification) {
      return res.status(404).json({
        error: 'Notification not found or access denied',
      });
    }

    res.json(notification);
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({
      error: 'Failed to mark notification as read',
    });
  }
});

// Marks all notifications belonging to the authenticated user as read.
app.patch('/api/notifications/read-all', requireAuth, async (req, res) => {
  try {
    await Notification.updateMany(
      {
        userId: req.userId,
        isRead: false,
      },
      {
        isRead: true,
      }
    );

    res.json({
      success: true,
      message: 'All notifications marked as read',
    });
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    res.status(500).json({
      error: 'Failed to mark notifications as read',
    });
  }
});

// ==========================================
// SUBMISSIONS & PROFESSOR FEEDBACK ENDPOINTS
// ==========================================

// Creates an initial student assignment submission or uploads a revised attempt.
app.post('/api/submissions/:taskId', requireAuth, async (req, res) => {
  try {
    const { taskId } = req.params;
    const { submissionText } = req.body;

    if (!submissionText || !submissionText.trim()) {
      return res.status(400).json({
        error: 'Submission content or link is required.',
      });
    }

    const task = await Task.findById(taskId);

    if (!task) {
      return res.status(404).json({
        error: 'Task/Assignment not found.',
      });
    }

    const trimmedText = submissionText.trim();
    let submission = await Submission.findOne({
      taskId: task._id,
      studentId: req.userId,
    });

    if (!submission) {
      submission = new Submission({
        taskId: task._id,
        taskTitle: task.title,
        studentId: req.user._id,
        studentName: req.user.name,
        studentEmail: req.user.email,
        professorId: task.assignedBy || null,
        currentAttempt: 1,
        status: 'submitted',
        submissionText: trimmedText,
        submittedAt: new Date(),
        attempts: [
          {
            attemptNumber: 1,
            submissionText: trimmedText,
            submittedAt: new Date(),
            status: 'submitted',
          },
        ],
      });
    } else {
      const nextAttemptNumber = (submission.currentAttempt || 1) + 1;
      submission.currentAttempt = nextAttemptNumber;
      submission.submissionText = trimmedText;
      submission.submittedAt = new Date();
      submission.status = 'submitted';
      submission.reviewedAt = null;
      submission.hodApproved = false;
      submission.hodApprovedAt = null;

      submission.attempts.push({
        attemptNumber: nextAttemptNumber,
        submissionText: trimmedText,
        submittedAt: new Date(),
        status: 'submitted',
      });
    }

    const savedSubmission = await submission.save();

    if (task.assignedBy) {
      await Notification.create({
        userId: task.assignedBy,
        taskId: task._id,
        taskTitle: task.title,
        message: `New submission received for "${task.title}" from ${req.user.name} (Attempt ${savedSubmission.currentAttempt}).`,
      });
    }

    res.status(201).json(savedSubmission);
  } catch (error) {
    console.error('Error submitting assignment:', error);
    res.status(500).json({
      error: 'Failed to record assignment submission.',
    });
  }
});

// Retrieves all assignment submissions belonging to the authenticated student.
app.get('/api/submissions/my', requireAuth, async (req, res) => {
  try {
    const submissions = await Submission.find({
      studentId: req.userId,
    }).sort({
      updatedAt: -1,
    });

    res.json(submissions);
  } catch (error) {
    console.error('Error fetching student submissions:', error);
    res.status(500).json({
      error: 'Failed to fetch student submissions.',
    });
  }
});

// Retrieves submission record and attempt history for a specific task.
app.get('/api/submissions/task/:taskId', requireAuth, async (req, res) => {
  try {
    const { taskId } = req.params;

    if (req.user.role === 'student') {
      const submission = await Submission.findOne({
        taskId: taskId,
        studentId: req.userId,
      });

      return res.json(submission || null);
    }

    const submissions = await Submission.find({
      taskId: taskId,
    }).sort({
      updatedAt: -1,
    });

    res.json(submissions);
  } catch (error) {
    console.error('Error fetching task submission:', error);
    res.status(500).json({
      error: 'Failed to fetch task submission.',
    });
  }
});

// Retrieves submissions awaiting review or historical reviews for professors and HOD.
app.get('/api/submissions/professor', requireAuth, async (req, res) => {
  try {
    if (req.user.role !== 'professor' && req.user.role !== 'hod') {
      return res.status(403).json({
        error: 'Access denied. Professor or HOD role required.',
      });
    }

    const filterQuery = {};
    if (req.query.status) {
      filterQuery.status = req.query.status;
    }

    const submissions = await Submission.find(filterQuery).sort({
      updatedAt: -1,
    });

    res.json(submissions);
  } catch (error) {
    console.error('Error fetching professor review submissions:', error);
    res.status(500).json({
      error: 'Failed to fetch submissions for review.',
    });
  }
});

// Submits professor feedback, assigns academic marks, and approves or requests revision.
app.post('/api/submissions/:id/feedback', requireAuth, async (req, res) => {
  try {
    if (req.user.role !== 'professor' && req.user.role !== 'hod') {
      return res.status(403).json({
        error: 'Only professors or HOD can provide review feedback.',
      });
    }

    const { id } = req.params;
    const { comments, marks, action } = req.body;

    if (!comments || !comments.trim()) {
      return res.status(400).json({
        error: 'Professor comments and feedback are required.',
      });
    }

    if (!action || !['approve', 'request_revision'].includes(action)) {
      return res.status(400).json({
        error: 'Valid action required: "approve" or "request_revision".',
      });
    }

    const submission = await Submission.findById(id);

    if (!submission) {
      return res.status(404).json({
        error: 'Submission record not found.',
      });
    }

    const trimmedComments = comments.trim();
    const parsedMarks = marks !== undefined && marks !== null && marks !== '' ? Number(marks) : null;
    const reviewDate = new Date();

    submission.professorComments = trimmedComments;
    submission.academicMarks = parsedMarks;
    submission.reviewedAt = reviewDate;
    submission.professorId = req.user._id;
    submission.professorName = req.user.name;

    // Helper function to find matching attempt for feedback update.
    const isCurrentAttempt = (att) => {
      return att.attemptNumber === submission.currentAttempt;
    };

    const currentAttemptRecord = submission.attempts.find(isCurrentAttempt);

    if (action === 'approve') {
      submission.status = 'approved_by_professor';

      if (currentAttemptRecord) {
        currentAttemptRecord.status = 'approved_by_professor';
        currentAttemptRecord.professorComments = trimmedComments;
        currentAttemptRecord.academicMarks = parsedMarks;
        currentAttemptRecord.reviewedAt = reviewDate;
      }

      await Notification.create({
        userId: submission.studentId,
        taskId: submission.taskId,
        taskTitle: submission.taskTitle,
        message: `Your submission for "${submission.taskTitle}" has been approved by Prof. ${req.user.name}. (Marks: ${parsedMarks ?? 'N/A'})`,
      });
    } else {
      submission.status = 'revision_requested';

      if (currentAttemptRecord) {
        currentAttemptRecord.status = 'revision_requested';
        currentAttemptRecord.professorComments = trimmedComments;
        currentAttemptRecord.academicMarks = parsedMarks;
        currentAttemptRecord.reviewedAt = reviewDate;
      }

      const shortPreview = trimmedComments.length > 70 ? `${trimmedComments.slice(0, 70)}...` : trimmedComments;

      await Notification.create({
        userId: submission.studentId,
        taskId: submission.taskId,
        taskTitle: submission.taskTitle,
        message: `Revision Requested for "${submission.taskTitle}" by Prof. ${req.user.name}: "${shortPreview}"`,
      });
    }

    const savedSubmission = await submission.save();
    res.json(savedSubmission);
  } catch (error) {
    console.error('Error recording professor feedback:', error);
    res.status(500).json({
      error: 'Failed to record professor feedback.',
    });
  }
});

// Retrieves submissions awaiting final departmental approval for the HOD.
app.get('/api/submissions/hod', requireAuth, async (req, res) => {
  try {
    if (req.user.role !== 'hod') {
      return res.status(403).json({
        error: 'Access denied. HOD role required.',
      });
    }

    const submissions = await Submission.find({
      status: {
        $in: ['approved_by_professor', 'approved_by_hod'],
      },
    }).sort({
      updatedAt: -1,
    });

    res.json(submissions);
  } catch (error) {
    console.error('Error fetching HOD approval queue:', error);
    res.status(500).json({
      error: 'Failed to fetch HOD approval queue.',
    });
  }
});

// Grants final department-level approval for a professor-approved submission.
app.post('/api/submissions/:id/hod-approve', requireAuth, async (req, res) => {
  try {
    if (req.user.role !== 'hod') {
      return res.status(403).json({
        error: 'Only HOD can grant final approval.',
      });
    }

    const { id } = req.params;
    const { remarks } = req.body;

    const submission = await Submission.findById(id);

    if (!submission) {
      return res.status(404).json({
        error: 'Submission record not found.',
      });
    }

    if (submission.status !== 'approved_by_professor') {
      return res.status(400).json({
        error: 'Submission must be approved by a professor before HOD approval.',
      });
    }

    const trimmedRemarks = remarks && remarks.trim() ? remarks.trim() : 'Final approval granted by HOD';
    const approvedAt = new Date();

    submission.status = 'approved_by_hod';
    submission.hodApproved = true;
    submission.hodApprovedAt = approvedAt;
    submission.hodRemarks = trimmedRemarks;

    // Helper function to find matching attempt for HOD approval update.
    const isCurrentAttempt = (att) => {
      return att.attemptNumber === submission.currentAttempt;
    };

    const currentAttemptRecord = submission.attempts.find(isCurrentAttempt);
    if (currentAttemptRecord) {
      currentAttemptRecord.status = 'approved_by_hod';
      currentAttemptRecord.hodRemarks = trimmedRemarks;
      currentAttemptRecord.hodReviewedAt = approvedAt;
    }

    const savedSubmission = await submission.save();

    await Notification.create({
      userId: submission.studentId,
      taskId: submission.taskId,
      taskTitle: submission.taskTitle,
      message: `Final HOD Approval granted for "${submission.taskTitle}".`,
    });

    if (submission.professorId) {
      await Notification.create({
        userId: submission.professorId,
        taskId: submission.taskId,
        taskTitle: submission.taskTitle,
        message: `HOD granted final approval for "${submission.taskTitle}" (${submission.studentName}).`,
      });
    }

    res.json(savedSubmission);
  } catch (error) {
    console.error('Error granting HOD approval:', error);
    res.status(500).json({
      error: 'Failed to record HOD approval.',
    });
  }
});

// Starts the HTTP server after initializing database connection and starting background reminder scheduler.
const startServer = async () => {
  await connectDatabase();
  startReminderScheduler();
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
};

startServer();
