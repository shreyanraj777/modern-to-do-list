// StudentSubmissionModal.jsx - Modal for submitting assignments, viewing professor feedback, and uploading revisions
import React, { useState } from 'react';
import { submitAssignmentApi } from '../api';

// Formats date into a human-readable local timestamp string.
const formatTimestamp = (dateVal) => {
  if (!dateVal) {
    return 'N/A';
  }
  const dateObj = new Date(dateVal);
  if (isNaN(dateObj.getTime())) {
    return 'N/A';
  }
  return dateObj.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

function StudentSubmissionModal({
  task,
  existingSubmission = null,
  onClose,
  onSubmissionComplete,
}) {
  const [submissionText, setSubmissionText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const currentAttemptNum = existingSubmission ? (existingSubmission.currentAttempt || 1) + 1 : 1;
  const isRevision = Boolean(existingSubmission && existingSubmission.status === 'revision_requested');
  const isApproved = Boolean(
    existingSubmission &&
      (existingSubmission.status === 'approved_by_professor' || existingSubmission.status === 'approved_by_hod')
  );

  // Handles textarea content changes for the submission input.
  const handleTextChange = (e) => {
    setSubmissionText(e.target.value);
    if (errorMessage) {
      setErrorMessage('');
    }
  };

  // Validates assignment input and dispatches submission to backend API.
  const handleSubmit = async (e) => {
    e.preventDefault();

    const trimmed = submissionText.trim();
    if (!trimmed) {
      setErrorMessage('Please provide submission text, assignment answers, or a project repository URL.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const taskId = task.id || task._id;
      const result = await submitAssignmentApi(taskId, {
        submissionText: trimmed,
      });

      onSubmissionComplete(result);
    } catch (err) {
      console.error('Submission error:', err);
      setErrorMessage(err.message || 'Failed to submit assignment. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card submission-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="modal-pretitle">DeptFlow Assignment Submission</div>
            <h3 className="modal-title">{task.title}</h3>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close dialog">
            ✕
          </button>
        </div>

        <div className="modal-body">
          {/* Assignment Metadata */}
          <div className="submission-meta-bar">
            <span>
              🎯 Max Marks: <strong>{task.maxMarks || 100}</strong>
            </span>
            {task.deadline && (
              <span>
                📅 Due: <strong>{formatTimestamp(task.deadline)}</strong>
              </span>
            )}
            {existingSubmission && (
              <span className={`submission-status-pill pill-${existingSubmission.status}`}>
                {existingSubmission.status === 'submitted' && '🕒 Under Review'}
                {existingSubmission.status === 'revision_requested' && '⚠️ Revision Required'}
                {existingSubmission.status === 'approved_by_professor' && '✅ Approved by Professor'}
                {existingSubmission.status === 'approved_by_hod' && '🏛️ Approved by HOD'}
              </span>
            )}
          </div>

          {/* Revision Required Prominent Alert Banner */}
          {isRevision && (
            <div className="revision-alert-banner">
              <div className="revision-alert-title">
                <span>⚠️</span>
                <strong>Revision Requested by Professor</strong>
              </div>
              <p className="revision-alert-comments">
                "{existingSubmission.professorComments || 'Please revise your assignment based on department standards.'}"
              </p>
              {existingSubmission.academicMarks !== null && existingSubmission.academicMarks !== undefined && (
                <div className="revision-alert-marks">
                  Current Evaluation: <strong>{existingSubmission.academicMarks} / {task.maxMarks || 100} marks</strong>
                </div>
              )}
            </div>
          )}

          {/* Approved Banner */}
          {isApproved && (
            <div className="approved-alert-banner">
              <div className="approved-alert-title">
                <span>🎉</span>
                <strong>Assignment Approved!</strong>
              </div>
              <p className="approved-alert-text">
                Academic Marks Awarded: <strong>{existingSubmission.academicMarks ?? 'N/A'} / {task.maxMarks || 100}</strong>
              </p>
              {existingSubmission.professorComments && (
                <p className="approved-alert-comments">
                  Professor Feedback: "{existingSubmission.professorComments}"
                </p>
              )}
              {existingSubmission.hodRemarks && (
                <p className="approved-alert-comments">
                  HOD Remarks: "{existingSubmission.hodRemarks}"
                </p>
              )}
            </div>
          )}

          {/* Submission / Resubmission Form */}
          {!isApproved && (
            <form onSubmit={handleSubmit} className="submission-form">
              {errorMessage && (
                <div className="input-error-banner" role="alert">
                  ⚠️ {errorMessage}
                </div>
              )}

              <div className="form-group">
                <label className="form-label" htmlFor="student-submission-text">
                  {existingSubmission
                    ? `Upload Revised Assignment (Attempt #${currentAttemptNum})`
                    : 'Assignment Content / Solution / Repository URL'}
                </label>
                <textarea
                  id="student-submission-text"
                  className="submission-textarea"
                  rows={4}
                  placeholder="Enter your completed assignment response, source code details, or project link..."
                  value={submissionText}
                  onChange={handleTextChange}
                  disabled={isSubmitting}
                  autoFocus
                />
              </div>

              <div className="submission-form-actions">
                <button type="button" className="btn btn-outline" onClick={onClose} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  {isSubmitting
                    ? 'Submitting...'
                    : isRevision
                    ? `Submit Revision (Attempt #${currentAttemptNum})`
                    : 'Submit Assignment'}
                </button>
              </div>
            </form>
          )}

          {/* Attempts History Timeline */}
          {existingSubmission && existingSubmission.attempts && existingSubmission.attempts.length > 0 && (
            <div className="attempts-history-section">
              <h4 className="attempts-history-heading">Submission & Feedback History</h4>
              <div className="attempts-list">
                {existingSubmission.attempts.map((att) => (
                  <div key={att.attemptNumber} className={`attempt-card attempt-status-${att.status}`}>
                    <div className="attempt-card-header">
                      <div className="attempt-card-title">
                        <span className="attempt-number-badge">Attempt #{att.attemptNumber}</span>
                        <span className="attempt-time">Submitted {formatTimestamp(att.submittedAt)}</span>
                      </div>
                      <span className={`attempt-status-tag tag-${att.status}`}>
                        {att.status === 'submitted' && 'Under Review'}
                        {att.status === 'revision_requested' && 'Revision Requested'}
                        {att.status === 'approved_by_professor' && 'Approved by Professor'}
                        {att.status === 'approved_by_hod' && 'Approved by HOD'}
                      </span>
                    </div>

                    <div className="attempt-submission-content">
                      <strong>Submission: </strong>
                      <span className="submission-text-body">{att.submissionText}</span>
                    </div>

                    {att.professorComments && (
                      <div className="attempt-feedback-box">
                        <div className="feedback-box-header">
                          <span>👨‍🏫 Professor Feedback</span>
                          {att.academicMarks !== null && att.academicMarks !== undefined && (
                            <span className="feedback-marks-badge">Marks: {att.academicMarks}</span>
                          )}
                        </div>
                        <p className="feedback-comments-text">"{att.professorComments}"</p>
                        {att.reviewedAt && (
                          <div className="feedback-time">Reviewed on {formatTimestamp(att.reviewedAt)}</div>
                        )}
                      </div>
                    )}

                    {att.hodRemarks && (
                      <div className="attempt-hod-box">
                        <span>🏛️ HOD Remarks: "{att.hodRemarks}"</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default StudentSubmissionModal;
