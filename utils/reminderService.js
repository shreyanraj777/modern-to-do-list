// utils/reminderService.js - Calculation, scheduling, and background triggering of deadline reminders
import Task from '../models/Task.js';
import Notification from '../models/Notification.js';

let reminderSchedulerInterval = null;

// Calculates the scheduled reminder trigger time and interval based on deadline and reference time.
export const calculateReminderSchedule = (deadlineValue, currentTime = new Date()) => {
  if (!deadlineValue) {
    return {
      reminderScheduledAt: null,
      reminderMinutes: null,
    };
  }

  const deadline = new Date(deadlineValue);
  if (isNaN(deadline.getTime())) {
    return {
      reminderScheduledAt: null,
      reminderMinutes: null,
    };
  }

  const now = new Date(currentTime);
  const diffMilliseconds = deadline.getTime() - now.getTime();

  // If deadline has already passed, do not schedule any reminder.
  if (diffMilliseconds <= 0) {
    return {
      reminderScheduledAt: null,
      reminderMinutes: null,
    };
  }

  const oneHourMilliseconds = 60 * 60 * 1000;
  let reminderMinutes = 15;

  if (diffMilliseconds > oneHourMilliseconds) {
    reminderMinutes = 30;
  } else {
    reminderMinutes = 15;
  }

  const reminderScheduledAt = new Date(deadline.getTime() - reminderMinutes * 60 * 1000);

  // If the calculated reminder time has already passed (deadline too close), do not send a late reminder.
  if (reminderScheduledAt <= now) {
    return {
      reminderScheduledAt: null,
      reminderMinutes: null,
    };
  }

  return {
    reminderScheduledAt: reminderScheduledAt,
    reminderMinutes: reminderMinutes,
  };
};

// Generates the human-readable reminder message according to specification rules.
export const generateReminderMessage = (taskTitle, reminderMinutes) => {
  if (reminderMinutes === 15) {
    return `Reminder: Your task '${taskTitle}' is due in 15 minutes. Please complete it on time!`;
  }

  return `Reminder: Your task '${taskTitle}' is due in 30 minutes. Don't forget to finish it!`;
};

// Evaluates all active tasks and creates notification records for tasks reaching their reminder time.
export const checkAndTriggerReminders = async (customTime = null) => {
  const now = customTime ? new Date(customTime) : new Date();

  // Query incomplete tasks whose reminder time has arrived and whose deadline is still in the future.
  const pendingTasks = await Task.find({
    completed: false,
    deadline: {
      $gt: now,
    },
    reminderScheduledAt: {
      $ne: null,
      $lte: now,
    },
    reminderSent: false,
  });

  const createdNotifications = [];

  // Helper function to process an individual task's reminder trigger.
  const processTaskReminder = async (task) => {
    // Prevent duplicate notification by checking existing record for this task and deadline version.
    const existingNotification = await Notification.findOne({
      taskId: task._id,
      deadline: task.deadline,
      reminderMinutes: task.reminderMinutes,
    });

    task.reminderSent = true;
    task.reminderSentAt = now;
    await task.save();

    if (!existingNotification) {
      const message = generateReminderMessage(task.title, task.reminderMinutes);

      const notification = new Notification({
        userId: task.userId,
        taskId: task._id,
        taskTitle: task.title,
        deadline: task.deadline,
        reminderMinutes: task.reminderMinutes,
        message: message,
        isRead: false,
        scheduledFor: task.reminderScheduledAt,
      });

      const savedNotification = await notification.save();
      createdNotifications.push(savedNotification);
    }
  };

  for (const task of pendingTasks) {
    await processTaskReminder(task);
  }

  return createdNotifications;
};

// Starts the recurring background reminder polling scheduler.
export const startReminderScheduler = (intervalMilliseconds = 15000) => {
  if (reminderSchedulerInterval) {
    clearInterval(reminderSchedulerInterval);
  }

  // Trigger an immediate check on startup to recover any missed reminders.
  checkAndTriggerReminders().catch((error) => {
    console.error('Error during initial reminder check on startup:', error);
  });

  // Helper callback executed on each scheduler tick.
  const handleSchedulerTick = () => {
    checkAndTriggerReminders().catch((error) => {
      console.error('Error in background reminder scheduler tick:', error);
    });
  };

  reminderSchedulerInterval = setInterval(handleSchedulerTick, intervalMilliseconds);
  console.log(`Reminder background scheduler active (polling every ${intervalMilliseconds / 1000}s).`);
};

// Stops the recurring background reminder polling scheduler.
export const stopReminderScheduler = () => {
  if (reminderSchedulerInterval) {
    clearInterval(reminderSchedulerInterval);
    reminderSchedulerInterval = null;
  }
};

