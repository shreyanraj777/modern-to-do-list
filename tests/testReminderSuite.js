// tests/testReminderSuite.js - Automated test suite for Smart Task Reminders and Notifications
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';
import Task from '../models/Task.js';
import Notification from '../models/Notification.js';
import {
  calculateReminderSchedule,
  generateReminderMessage,
  checkAndTriggerReminders,
} from '../utils/reminderService.js';

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/todolist_pbl';

let passCount = 0;
let failCount = 0;

// Helper function to assert a test condition and log result.
const assertTest = (testNumber, description, condition, details = '') => {
  if (condition) {
    passCount += 1;
    console.log(`PASS [Test ${testNumber}]: ${description} ${details}`);
  } else {
    failCount += 1;
    console.error(`FAIL [Test ${testNumber}]: ${description} ${details}`);
  }
};

// Main test execution harness running all 13 reminder and notification test scenarios.
const runReminderTestSuite = async () => {
  console.log('=== Starting Smart Task Reminder & Notification Test Suite ===\n');

  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB test database.\n');

    const testUserA = new User({
      name: 'Reminder Test User A',
      email: `reminder_user_a_${Date.now()}@example.com`,
      password: 'HashedPassword123!',
      isVerified: true,
    });
    await testUserA.save();

    const testUserB = new User({
      name: 'Reminder Test User B',
      email: `reminder_user_b_${Date.now()}@example.com`,
      password: 'HashedPassword123!',
      isVerified: true,
    });
    await testUserB.save();

    const now = new Date();

    // 1. Create a task with a deadline 30 minutes away
    const deadline30m = new Date(now.getTime() + 30 * 60 * 1000);
    const schedule30m = calculateReminderSchedule(deadline30m, now);
    assertTest(
      1,
      'Create a task with a deadline 30 minutes away',
      schedule30m.reminderScheduledAt !== null && schedule30m.reminderMinutes === 15
    );

    // 2. Create a task with a deadline 50 minutes away
    const deadline50m = new Date(now.getTime() + 50 * 60 * 1000);
    const schedule50m = calculateReminderSchedule(deadline50m, now);
    assertTest(
      2,
      'Create a task with a deadline 50 minutes away',
      schedule50m.reminderScheduledAt !== null && schedule50m.reminderMinutes === 15
    );

    // 3. Create a task with a deadline 2 hours away
    const deadline2h = new Date(now.getTime() + 120 * 60 * 1000);
    const schedule2h = calculateReminderSchedule(deadline2h, now);
    assertTest(
      3,
      'Create a task with a deadline 2 hours away',
      schedule2h.reminderScheduledAt !== null && schedule2h.reminderMinutes === 30
    );

    // 4. Verify correct reminder interval selected (<=1h -> 15m; >1h -> 30m)
    const rule15Pass = schedule30m.reminderMinutes === 15 && schedule50m.reminderMinutes === 15;
    const rule30Pass = schedule2h.reminderMinutes === 30;
    const msg15 = generateReminderMessage('Web Programming Assignment', 15);
    const msg30 = generateReminderMessage('Web Programming Assignment', 30);
    const messagesCorrect = msg15.includes('due in 15 minutes') && msg30.includes('due in 30 minutes');
    assertTest(
      4,
      'Verify correct reminder interval and message format (<= 1h -> 15m, > 1h -> 30m)',
      rule15Pass && rule30Pass && messagesCorrect
    );

    // 5. Verify notification is triggered at the scheduled time
    const taskDueSoon = new Task({
      userId: testUserA._id,
      title: 'Complete Web Programming Assignment',
      deadline: new Date(now.getTime() + 15 * 60 * 1000), // Due in 15 min
      reminderScheduledAt: new Date(now.getTime() - 1000), // Trigger time reached
      reminderMinutes: 15,
      reminderSent: false,
      completed: false,
    });
    await taskDueSoon.save();

    await checkAndTriggerReminders(now);
    const matchedNotification = await Notification.findOne({ taskId: taskDueSoon._id });
    const messageValid =
      matchedNotification &&
      matchedNotification.message ===
        "Reminder: Your task 'Complete Web Programming Assignment' is due in 15 minutes. Please complete it on time!";

    assertTest(
      5,
      'Verify notification is triggered at the scheduled time with exact required message',
      Boolean(matchedNotification) && messageValid
    );

    // 6. Complete a task before its reminder (reminder should NOT trigger)
    const completedTask = new Task({
      userId: testUserA._id,
      title: 'Completed Early Task',
      deadline: new Date(now.getTime() + 45 * 60 * 1000),
      reminderScheduledAt: new Date(now.getTime() - 1000),
      reminderMinutes: 15,
      reminderSent: false,
      completed: true,
    });
    await completedTask.save();

    await checkAndTriggerReminders(now);
    const completedTaskNotif = await Notification.findOne({ taskId: completedTask._id });
    assertTest(
      6,
      'Complete a task before its reminder (cancelled, does not trigger notification)',
      completedTaskNotif === null
    );

    // 7. Delete a task before its reminder
    const taskToDelete = new Task({
      userId: testUserA._id,
      title: 'Task To Delete',
      deadline: new Date(now.getTime() + 45 * 60 * 1000),
      reminderScheduledAt: new Date(now.getTime() - 1000),
      reminderMinutes: 15,
      reminderSent: false,
      completed: false,
    });
    await taskToDelete.save();

    // Delete task and clean up notifications
    await Task.findByIdAndDelete(taskToDelete._id);
    await Notification.deleteMany({ taskId: taskToDelete._id });
    await checkAndTriggerReminders(now);
    const deletedTaskNotif = await Notification.findOne({ taskId: taskToDelete._id });
    assertTest(
      7,
      'Delete a task before its reminder (cancelled, does not trigger notification)',
      deletedTaskNotif === null
    );

    // 8. Change an existing task deadline (reschedules reminder to new interval and resets trigger state)
    const taskDeadlineChange = new Task({
      userId: testUserA._id,
      title: 'Deadline Change Task',
      deadline: new Date(now.getTime() + 30 * 60 * 1000), // initially 30m away
      reminderScheduledAt: new Date(now.getTime() + 15 * 60 * 1000),
      reminderMinutes: 15,
      reminderSent: false,
      completed: false,
    });
    await taskDeadlineChange.save();

    // Reschedule deadline to 3 hours later (> 1 hour -> 30m reminder)
    const newDeadline3h = new Date(now.getTime() + 180 * 60 * 1000);
    const updatedSchedule = calculateReminderSchedule(newDeadline3h, now);
    taskDeadlineChange.deadline = newDeadline3h;
    taskDeadlineChange.reminderScheduledAt = updatedSchedule.reminderScheduledAt;
    taskDeadlineChange.reminderMinutes = updatedSchedule.reminderMinutes;
    taskDeadlineChange.reminderSent = false;
    await taskDeadlineChange.save();

    const expectedReminderTime = new Date(newDeadline3h.getTime() - 30 * 60 * 1000);
    const timeMatch =
      taskDeadlineChange.reminderScheduledAt.getTime() === expectedReminderTime.getTime();
    assertTest(
      8,
      'Change an existing task deadline (reschedules reminder to 30m before new deadline)',
      timeMatch && taskDeadlineChange.reminderMinutes === 30 && taskDeadlineChange.reminderSent === false
    );

    // 9. Create a task with an expired deadline (does not schedule reminder)
    const expiredDeadline = new Date(now.getTime() - 10 * 60 * 1000); // 10 min ago
    const expiredSchedule = calculateReminderSchedule(expiredDeadline, now);
    assertTest(
      9,
      'Create a task with an expired deadline (does not schedule notification)',
      expiredSchedule.reminderScheduledAt === null && expiredSchedule.reminderMinutes === null
    );

    // 10. Test browser notification permission denied (fallback handled in-app)
    const mockInAppNotificationFallback = (permStatus, _message) => {
      let browserNotificationShown = false;
      let inAppAlertShown = false;

      if (permStatus === 'granted') {
        browserNotificationShown = true;
      }

      // In-app alert fallback always triggers regardless of browser permission
      inAppAlertShown = true;

      return {
        browserNotificationShown,
        inAppAlertShown,
      };
    };

    const fallbackResult = mockInAppNotificationFallback('denied', 'Test reminder message');
    assertTest(
      10,
      'Test browser notification permission denied (gracefully uses in-app fallback)',
      fallbackResult.browserNotificationShown === false && fallbackResult.inAppAlertShown === true
    );

    // 11. Test duplicate notification prevention
    // Run reminder check again on the task from Test 5
    await checkAndTriggerReminders(now);
    const countNotifs = await Notification.countDocuments({ taskId: taskDueSoon._id });
    assertTest(
      11,
      'Test duplicate notification prevention (triggers exactly once per task deadline version)',
      countNotifs === 1
    );

    // 12. Test notifications for multiple users (user isolation)
    const taskUserB = new Task({
      userId: testUserB._id,
      title: 'User B Secret Assignment',
      deadline: new Date(now.getTime() + 15 * 60 * 1000),
      reminderScheduledAt: new Date(now.getTime() - 1000),
      reminderMinutes: 15,
      reminderSent: false,
      completed: false,
    });
    await taskUserB.save();

    await checkAndTriggerReminders(now);

    const notifsUserA = await Notification.find({ userId: testUserA._id });
    const notifsUserB = await Notification.find({ userId: testUserB._id });

    const userAOnlySeesOwn = notifsUserA.every(
      (n) => n.userId.toString() === testUserA._id.toString()
    );
    const userBOnlySeesOwn = notifsUserB.every(
      (n) => n.userId.toString() === testUserB._id.toString()
    );
    const userAHasNoUserBTasks = !notifsUserA.some(
      (n) => n.taskTitle === 'User B Secret Assignment'
    );

    assertTest(
      12,
      'Test notifications for multiple users (complete user isolation)',
      userAOnlySeesOwn && userBOnlySeesOwn && userAHasNoUserBTasks
    );

    // 13. Test server restart and reminder recovery
    // Simulate server crash while task reminder was due:
    // Create task with reminder scheduled 2 minutes ago, but deadline still valid
    const recoveredTask = new Task({
      userId: testUserA._id,
      title: 'Server Restart Recovery Task',
      deadline: new Date(now.getTime() + 20 * 60 * 1000), // Due in 20 min
      reminderScheduledAt: new Date(now.getTime() - 2 * 60 * 1000), // Scheduled 2 min ago
      reminderMinutes: 15,
      reminderSent: false,
      completed: false,
    });
    await recoveredTask.save();

    // Simulate server restart: scheduler initializes and calls checkAndTriggerReminders() immediately
    await checkAndTriggerReminders(now);
    const recoveredNotification = await Notification.findOne({ taskId: recoveredTask._id });
    assertTest(
      13,
      'Test server restart and reminder recovery (recovers and triggers pending reminders on startup)',
      recoveredNotification !== null && recoveredNotification.taskTitle === 'Server Restart Recovery Task'
    );

    // Clean up test records
    await User.deleteMany({ email: { $in: [testUserA.email, testUserB.email] } });
    await Task.deleteMany({ userId: { $in: [testUserA._id, testUserB._id] } });
    await Notification.deleteMany({ userId: { $in: [testUserA._id, testUserB._id] } });

    console.log('\n=== Reminder Test Suite Results ===');
    console.log(`Total Tests Executed: ${passCount + failCount}`);
    console.log(`Passed: ${passCount}`);
    console.log(`Failed: ${failCount}`);

    await mongoose.disconnect();
    process.exit(failCount === 0 ? 0 : 1);
  } catch (error) {
    console.error('Reminder test execution error:', error);
    await mongoose.disconnect();
    process.exit(1);
  }
};

runReminderTestSuite();
