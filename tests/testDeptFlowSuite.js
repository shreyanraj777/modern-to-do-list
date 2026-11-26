// tests/testDeptFlowSuite.js - Comprehensive test suite for DeptFlow Professor Comments, Feedback, and HOD Approvals
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';
import Task from '../models/Task.js';
import Submission from '../models/Submission.js';
import Notification from '../models/Notification.js';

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

// Main test execution harness verifying the complete 10-step DeptFlow workflow.
const runDeptFlowTestSuite = async () => {
  console.log('=== Starting DeptFlow Professor Comments & Feedback Test Suite ===\n');

  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB test database.\n');

    const timestamp = Date.now();

    // Setup Test Users for Student, Professor, and HOD roles
    const testStudent = new User({
      name: 'Test Student Alice',
      email: `student_alice_${timestamp}@deptflow.edu`,
      password: 'HashedPassword123!',
      role: 'student',
      isVerified: true,
    });
    await testStudent.save();

    const testProfessor = new User({
      name: 'Prof. Robert Miller',
      email: `prof_miller_${timestamp}@deptflow.edu`,
      password: 'HashedPassword123!',
      role: 'professor',
      isVerified: true,
    });
    await testProfessor.save();

    const testHod = new User({
      name: 'Dr. Evelyn Clark (HOD)',
      email: `hod_clark_${timestamp}@deptflow.edu`,
      password: 'HashedPassword123!',
      role: 'hod',
      isVerified: true,
    });
    await testHod.save();

    assertTest(1, 'User roles verified correctly for Student, Professor, and HOD',
      testStudent.role === 'student' && testProfessor.role === 'professor' && testHod.role === 'hod');

    // Step 1: Professor assigns an assignment task
    const testTask = new Task({
      userId: testProfessor._id,
      assignedBy: testProfessor._id,
      maxMarks: 100,
      title: 'Lab 4: Distributed Database Replication',
      description: 'Implement distributed consensus and submit source code repository link.',
      priority: 'High',
      deadline: new Date(Date.now() + 86400000 * 3),
      completed: false,
    });
    await testTask.save();

    assertTest(2, 'Professor assigned task created with maxMarks and assignedBy',
      testTask.maxMarks === 100 && testTask.assignedBy.equals(testProfessor._id));

    // Step 2: Student submits initial assignment (Attempt 1)
    const initialSubmissionText = 'Initial attempt: implemented primary-backup replication with basic failover.';
    const initialSubmission = new Submission({
      taskId: testTask._id,
      taskTitle: testTask.title,
      studentId: testStudent._id,
      studentName: testStudent.name,
      studentEmail: testStudent.email,
      professorId: testProfessor._id,
      professorName: testProfessor.name,
      currentAttempt: 1,
      status: 'submitted',
      submissionText: initialSubmissionText,
      submittedAt: new Date(),
      attempts: [
        {
          attemptNumber: 1,
          submissionText: initialSubmissionText,
          submittedAt: new Date(),
          status: 'submitted',
        },
      ],
    });
    await initialSubmission.save();

    assertTest(3, 'Student initial submission created with Attempt #1 and status "submitted"',
      initialSubmission.currentAttempt === 1 &&
      initialSubmission.status === 'submitted' &&
      initialSubmission.attempts.length === 1);

    // Step 3: Professor reviews Attempt 1 and requests revision with comments
    const profComment1 = 'Good start on replication, but failover handling lacks quorum consensus. Please add Raft election logic.';
    initialSubmission.status = 'revision_requested';
    initialSubmission.professorComments = profComment1;
    initialSubmission.academicMarks = 60;
    initialSubmission.reviewedAt = new Date();
    initialSubmission.professorId = testProfessor._id;
    initialSubmission.professorName = testProfessor.name;

    const attempt1Record = initialSubmission.attempts.find((a) => a.attemptNumber === 1);
    if (attempt1Record) {
      attempt1Record.status = 'revision_requested';
      attempt1Record.professorComments = profComment1;
      attempt1Record.academicMarks = 60;
      attempt1Record.reviewedAt = new Date();
    }
    await initialSubmission.save();

    // Trigger notification to student
    const studentRevisionNotif = await Notification.create({
      userId: testStudent._id,
      taskId: testTask._id,
      taskTitle: testTask.title,
      message: `Revision Requested for "${testTask.title}" by Prof. ${testProfessor.name}: "${profComment1.slice(0, 70)}..."`,
    });

    assertTest(4, 'Professor comments recorded and status updated to "revision_requested"',
      initialSubmission.status === 'revision_requested' &&
      initialSubmission.professorComments === profComment1 &&
      initialSubmission.attempts[0].professorComments === profComment1);

    assertTest(5, 'Revision requested notification dispatched to student',
      studentRevisionNotif.userId.equals(testStudent._id) &&
      studentRevisionNotif.message.includes('Revision Requested'));

    // Step 4: Student views feedback and submits revised assignment (Attempt 2)
    const revisedSubmissionText = 'Revised Attempt 2: Added Raft consensus algorithm with leader election and log replication.';
    const nextAttemptNumber = initialSubmission.currentAttempt + 1;
    initialSubmission.currentAttempt = nextAttemptNumber;
    initialSubmission.submissionText = revisedSubmissionText;
    initialSubmission.submittedAt = new Date();
    initialSubmission.status = 'submitted';
    initialSubmission.reviewedAt = null;

    initialSubmission.attempts.push({
      attemptNumber: nextAttemptNumber,
      submissionText: revisedSubmissionText,
      submittedAt: new Date(),
      status: 'submitted',
    });
    await initialSubmission.save();

    assertTest(6, 'Student resubmitted assignment with Attempt #2 and status "submitted"',
      initialSubmission.currentAttempt === 2 &&
      initialSubmission.status === 'submitted' &&
      initialSubmission.attempts.length === 2);

    // Step 5: Verify previous comments and attempt history remain accessible and immutable
    const attempt1Preserved = initialSubmission.attempts[0];
    const attempt2Current = initialSubmission.attempts[1];

    assertTest(7, 'Attempt #1 history and professor comments remain fully preserved after resubmission',
      attempt1Preserved.attemptNumber === 1 &&
      attempt1Preserved.professorComments === profComment1 &&
      attempt1Preserved.academicMarks === 60 &&
      attempt1Preserved.submissionText === initialSubmissionText);

    assertTest(8, 'Attempt #2 has fresh submitted status and distinct text',
      attempt2Current.attemptNumber === 2 &&
      attempt2Current.status === 'submitted' &&
      attempt2Current.submissionText === revisedSubmissionText);

    // Step 6: Professor reviews Attempt 2 and approves
    const profComment2 = 'Excellent revision! Raft leader election is properly implemented with heartbeats and term checks.';
    const finalMarks = 95;
    initialSubmission.status = 'approved_by_professor';
    initialSubmission.professorComments = profComment2;
    initialSubmission.academicMarks = finalMarks;
    initialSubmission.reviewedAt = new Date();

    const attempt2Record = initialSubmission.attempts.find((a) => a.attemptNumber === 2);
    if (attempt2Record) {
      attempt2Record.status = 'approved_by_professor';
      attempt2Record.professorComments = profComment2;
      attempt2Record.academicMarks = finalMarks;
      attempt2Record.reviewedAt = new Date();
    }
    await initialSubmission.save();

    const studentApprovalNotif = await Notification.create({
      userId: testStudent._id,
      taskId: testTask._id,
      taskTitle: testTask.title,
      message: `Your submission for "${testTask.title}" has been approved by Prof. ${testProfessor.name}. (Marks: ${finalMarks})`,
    });

    assertTest(9, 'Professor approved Attempt #2, awarded 95 marks, and updated status to "approved_by_professor"',
      initialSubmission.status === 'approved_by_professor' &&
      initialSubmission.academicMarks === 95 &&
      initialSubmission.attempts[1].status === 'approved_by_professor' &&
      studentApprovalNotif.message.includes('95'));

    // Step 7: HOD reviews professor-approved submission and grants final approval
    const hodQueueSubmissions = await Submission.find({
      status: 'approved_by_professor',
      taskId: testTask._id,
    });

    assertTest(10, 'Submission correctly appears in HOD departmental approval queue',
      hodQueueSubmissions.length === 1 &&
      hodQueueSubmissions[0]._id.equals(initialSubmission._id));

    const hodRemarks = 'Departmental final approval granted. Academic evaluation and marks verified.';
    initialSubmission.status = 'approved_by_hod';
    initialSubmission.hodApproved = true;
    initialSubmission.hodApprovedAt = new Date();
    initialSubmission.hodRemarks = hodRemarks;

    if (attempt2Record) {
      attempt2Record.status = 'approved_by_hod';
      attempt2Record.hodRemarks = hodRemarks;
      attempt2Record.hodReviewedAt = new Date();
    }
    await initialSubmission.save();

    const finalHodNotifStudent = await Notification.create({
      userId: testStudent._id,
      taskId: testTask._id,
      taskTitle: testTask.title,
      message: `Final HOD Approval granted for "${testTask.title}".`,
    });

    const finalHodNotifProf = await Notification.create({
      userId: testProfessor._id,
      taskId: testTask._id,
      taskTitle: testTask.title,
      message: `HOD granted final approval for "${testTask.title}" (${testStudent.name}).`,
    });

    assertTest(11, 'HOD granted final authorization, status updated to "approved_by_hod"',
      initialSubmission.status === 'approved_by_hod' &&
      initialSubmission.hodApproved === true &&
      initialSubmission.hodRemarks === hodRemarks);

    assertTest(12, 'HOD approval notifications dispatched to both student and professor',
      finalHodNotifStudent.message.includes('Final HOD Approval') &&
      finalHodNotifProf.message.includes('HOD granted final approval'));

    // Clean up test records
    await Submission.deleteMany({ taskId: testTask._id });
    await Task.deleteOne({ _id: testTask._id });
    await Notification.deleteMany({ taskId: testTask._id });
    await User.deleteMany({ _id: { $in: [testStudent._id, testProfessor._id, testHod._id] } });

    console.log('\nCleaned up test data.');

    console.log(`\n========================================`);
    console.log(`DeptFlow Test Suite Results: ${passCount} Passed, ${failCount} Failed`);
    console.log(`========================================\n`);

    if (failCount > 0) {
      process.exit(1);
    }
  } catch (suiteError) {
    console.error('Test Suite Exception:', suiteError);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
};

runDeptFlowTestSuite();
