// ProfessorDashboard.jsx - Professor submission evaluation panel for reviewing assignments and providing feedback
import React, { useState, useEffect } from 'react';
import { fetchProfessorSubmissionsApi, submitProfessorFeedbackApi } from '../api';

// Formats an ISO date into a localized timestamp string.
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

function ProfessorDashboard({ onToast }) {
  const [submissions, setSubmissions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterTab, setFilterTab] = useState('submitted'); // 'all' | 'submitted' | 'revision_requested' | 'approved'
  const [activeReviewSubmission, setActiveReviewSubmission] = useState(null);

  // Form state for review modal
  const [comments, setComments] = useState('');
  const [academicMarks, setAcademicMarks] = useState('');
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');

  // Refreshes submissions from backend API for professor evaluation.
  const handleRefresh = async () => {
    setIsLoading(true);
    try {
      const data = await fetchProfessorSubmissionsApi();
      setSubmissions(data);
    } catch (err) {
      console.error('Failed to refresh professor submissions:', err);
      if (onToast) {
        onToast('Failed to load submissions from server.', 'warning');
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    // Fetches initial submissions for professor review on mount.
    const fetchInitial = async () => {
      try {
        const data = await fetchProfessorSubmissionsApi();
        if (isMounted) {
          setSubmissions(data);
        }
      } catch (err) {
        if (isMounted) {
          console.error('Failed to load professor submissions:', err);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchInitial();

    return () => {
      isMounted = false;
    };
  }, []);

  // Opens the review modal for a specific submission and initializes form values.
  const handleOpenReview = (submission) => {
    setActiveReviewSubmission(submission);
    setComments(submission.professorComments || '');
    setAcademicMarks(submission.academicMarks !== null && submission.academicMarks !== undefined ? String(submission.academicMarks) : '');
    setFeedbackError('');
  };

  // Closes the review modal and resets input state.
  const handleCloseReview = () => {
    setActiveReviewSubmission(null);
    setComments('');
    setAcademicMarks('');
    setFeedbackError('');
  };

  // Handles submitting the professor review decision (Approve or Request Revision).
  const handleAction = async (action) => {
    const trimmedComments = comments.trim();
    if (!trimmedComments) {
      setFeedbackError('Written comments and feedback are required before submitting review.');
      return;
    }

    if (action === 'approve') {
      if (academicMarks === '' || isNaN(Number(academicMarks)) || Number(academicMarks) < 0 || Number(academicMarks) > 100) {
        setFeedbackError('Please enter valid academic marks between 0 and 100 for approved submissions.');
        return;
      }
    }

    setIsSubmittingFeedback(true);
    setFeedbackError('');

    try {
      const subId = activeReviewSubmission.id || activeReviewSubmission._id;
      const updated = await submitProfessorFeedbackApi(subId, {
        comments: trimmedComments,
        marks: academicMarks !== '' ? Number(academicMarks) : null,
        action: action,
      });

      // Update local submissions list
      setSubmissions((prev) =>
        prev.map((sub) => {
          const currentId = sub.id || sub._id;
          if (currentId === subId) {
            return updated;
          }
          return sub;
        })
      );

      if (action === 'approve') {
        if (onToast) {
          onToast(`Submission approved and forwarded to HOD for final approval!`, 'success');
        }
      } else {
        if (onToast) {
          onToast(`Revision requested. Student has been notified with your feedback.`, 'info');
        }
      }

      handleCloseReview();
    } catch (err) {
      console.error('Feedback submit error:', err);
      setFeedbackError(err.message || 'Failed to submit feedback.');
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  // Filters submissions list according to currently selected navigation tab.
  const getFilteredSubmissions = () => {
    return submissions.filter((sub) => {
      if (filterTab === 'submitted') {
        return sub.status === 'submitted';
      }
      if (filterTab === 'revision_requested') {
        return sub.status === 'revision_requested';
      }
      if (filterTab === 'approved') {
        return sub.status === 'approved_by_professor' || sub.status === 'approved_by_hod';
      }
      return true;
    });
  };

  const filteredList = getFilteredSubmissions();

  // Calculate summary metrics
  const countAwaiting = submissions.filter((s) => s.status === 'submitted').length;
  const countRevision = submissions.filter((s) => s.status === 'revision_requested').length;
  const countApproved = submissions.filter((s) => s.status === 'approved_by_professor' || s.status === 'approved_by_hod').length;

  return (
    <section className="professor-dashboard-section">
      <div className="section-header-row">
        <div>
          <h2 className="section-heading">👨‍🏫 Professor Review Dashboard</h2>
          <p className="section-subheading">
            Review student submissions, evaluate academic work, award marks, and provide constructive feedback.
          </p>
        </div>
        <button type="button" className="btn btn-sm btn-outline" onClick={handleRefresh} disabled={isLoading}>
          🔄 Refresh
        </button>
      </div>

      {/* Metric Cards Row */}
      <div className="stats-grid">
        <div
          className={`stat-card ${filterTab === 'submitted' ? 'active-stat-card' : ''}`}
          onClick={() => setFilterTab('submitted')}
        >
          <div className="stat-header">
            <span className="stat-label">Awaiting Review</span>
            <span className="stat-badge badge-warning">Action Needed</span>
          </div>
          <div className="stat-body">
            <span className="stat-value">{countAwaiting}</span>
            <span className="stat-hint">Needs professor review</span>
          </div>
        </div>

        <div
          className={`stat-card ${filterTab === 'revision_requested' ? 'active-stat-card' : ''}`}
          onClick={() => setFilterTab('revision_requested')}
        >
          <div className="stat-header">
            <span className="stat-label">Revisions Requested</span>
            <span className="stat-badge badge-danger">In Progress</span>
          </div>
          <div className="stat-body">
            <span className="stat-value">{countRevision}</span>
            <span className="stat-hint">Waiting for resubmission</span>
          </div>
        </div>

        <div
          className={`stat-card ${filterTab === 'approved' ? 'active-stat-card' : ''}`}
          onClick={() => setFilterTab('approved')}
        >
          <div className="stat-header">
            <span className="stat-label">Approved Submissions</span>
            <span className="stat-badge badge-success">Evaluated</span>
          </div>
          <div className="stat-body">
            <span className="stat-value">{countApproved}</span>
            <span className="stat-hint">Forwarded to HOD</span>
          </div>
        </div>

        <div
          className={`stat-card ${filterTab === 'all' ? 'active-stat-card' : ''}`}
          onClick={() => setFilterTab('all')}
        >
          <div className="stat-header">
            <span className="stat-label">Total Submissions</span>
            <span className="stat-badge badge-info">Dept Records</span>
          </div>
          <div className="stat-body">
            <span className="stat-value">{submissions.length}</span>
            <span className="stat-hint">All department attempts</span>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="sub-filter-tabs">
        <button
          type="button"
          className={`sub-tab-btn ${filterTab === 'submitted' ? 'active' : ''}`}
          onClick={() => setFilterTab('submitted')}
        >
          🕒 Awaiting Review ({countAwaiting})
        </button>
        <button
          type="button"
          className={`sub-tab-btn ${filterTab === 'revision_requested' ? 'active' : ''}`}
          onClick={() => setFilterTab('revision_requested')}
        >
          ⚠️ Revisions Requested ({countRevision})
        </button>
        <button
          type="button"
          className={`sub-tab-btn ${filterTab === 'approved' ? 'active' : ''}`}
          onClick={() => setFilterTab('approved')}
        >
          ✅ Approved ({countApproved})
        </button>
        <button
          type="button"
          className={`sub-tab-btn ${filterTab === 'all' ? 'active' : ''}`}
          onClick={() => setFilterTab('all')}
        >
          📋 All ({submissions.length})
        </button>
      </div>

      {/* Submissions Table / Cards */}
      <div className="submissions-container">
        {isLoading ? (
          <div className="empty-state">
            <p className="empty-title">Loading department submissions...</p>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="empty-state">
            <p className="empty-title">No submissions in this category</p>
            <p className="empty-desc">
              {filterTab === 'submitted'
                ? 'Great! There are no submissions currently pending your review.'
                : 'No submission records match the selected filter.'}
            </p>
          </div>
        ) : (
          <div className="submissions-card-list">
            {filteredList.map((sub) => {
              const subId = sub.id || sub._id;
              const isPending = sub.status === 'submitted';

              return (
                <div key={subId} className={`submission-row-card status-${sub.status}`}>
                  <div className="submission-row-main">
                    <div className="submission-student-info">
                      <div className="student-name-row">
                        <strong className="student-name">{sub.studentName}</strong>
                        <span className="student-email">({sub.studentEmail})</span>
                        <span className="attempt-badge">Attempt #{sub.currentAttempt || 1}</span>
                      </div>
                      <div className="submission-task-title">
                        Assignment: <span>{sub.taskTitle}</span>
                      </div>
                    </div>

                    <div className="submission-status-col">
                      <span className={`submission-status-tag tag-${sub.status}`}>
                        {sub.status === 'submitted' && '🕒 Awaiting Review'}
                        {sub.status === 'revision_requested' && '⚠️ Revision Requested'}
                        {sub.status === 'approved_by_professor' && `✅ Approved (${sub.academicMarks ?? 'N/A'} pts)`}
                        {sub.status === 'approved_by_hod' && `🏛️ HOD Approved (${sub.academicMarks ?? 'N/A'} pts)`}
                      </span>
                      <span className="submission-timestamp">
                        Submitted: {formatTimestamp(sub.submittedAt || sub.updatedAt)}
                      </span>
                    </div>

                    <div className="submission-actions-col">
                      <button
                        type="button"
                        className={`btn btn-sm ${isPending ? 'btn-primary' : 'btn-outline'}`}
                        onClick={() => handleOpenReview(sub)}
                      >
                        {isPending ? '✍️ Review & Evaluate' : '📄 View Evaluation'}
                      </button>
                    </div>
                  </div>

                  {/* Submission Text Preview */}
                  <div className="submission-content-preview">
                    <strong>Work Submitted: </strong>
                    <span>{sub.submissionText}</span>
                  </div>

                  {/* Feedback Summary If Evaluated */}
                  {sub.professorComments && (
                    <div className="submission-comments-preview">
                      <strong>Feedback: </strong>"{sub.professorComments}"
                      {sub.academicMarks !== null && sub.academicMarks !== undefined && (
                        <span className="marks-pill">Marks: {sub.academicMarks} / 100</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Professor Review Modal */}
      {activeReviewSubmission && (
        <div className="modal-overlay" onClick={handleCloseReview} role="dialog" aria-modal="true">
          <div className="modal-card review-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div className="modal-pretitle">Academic Submission Evaluation</div>
                <h3 className="modal-title">
                  {activeReviewSubmission.taskTitle} — {activeReviewSubmission.studentName}
                </h3>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={handleCloseReview}
                aria-label="Close dialog"
              >
                ✕
              </button>
            </div>

            <div className="modal-body">
              {/* Submission Details Bar */}
              <div className="submission-meta-bar">
                <span>
                  👤 Student: <strong>{activeReviewSubmission.studentName}</strong> ({activeReviewSubmission.studentEmail})
                </span>
                <span>
                  🔄 Attempt: <strong>#{activeReviewSubmission.currentAttempt || 1}</strong>
                </span>
                <span>
                  🕒 Submitted: <strong>{formatTimestamp(activeReviewSubmission.submittedAt)}</strong>
                </span>
              </div>

              {/* Student Submission Content Box */}
              <div className="review-submission-box">
                <label className="form-label">
                  Student's Submitted Work (Attempt #{activeReviewSubmission.currentAttempt || 1})
                </label>
                <div className="submission-text-display">
                  {activeReviewSubmission.submissionText}
                </div>
              </div>

              {/* Error Message */}
              {feedbackError && (
                <div className="input-error-banner" role="alert">
                  ⚠️ {feedbackError}
                </div>
              )}

              {/* Evaluation Form */}
              <div className="review-form-section">
                <div className="form-group">
                  <label className="form-label" htmlFor="professor-marks">
                    Academic Marks (0 - 100) <span className="text-muted">(Required for Approval)</span>
                  </label>
                  <input
                    id="professor-marks"
                    type="number"
                    min="0"
                    max="100"
                    className="auth-input"
                    placeholder="e.g. 85"
                    value={academicMarks}
                    onChange={(e) => setAcademicMarks(e.target.value)}
                    disabled={isSubmittingFeedback}
                    style={{ maxWidth: '160px' }}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="professor-comments">
                    Professor Comments & Feedback <span className="text-danger">*</span>
                  </label>
                  <textarea
                    id="professor-comments"
                    className="submission-textarea"
                    rows={4}
                    placeholder="Enter academic feedback, strengths, areas for improvement, or revision instructions..."
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    disabled={isSubmittingFeedback}
                  />
                </div>

                {/* Action Buttons: Request Revision vs Approve */}
                <div className="review-action-buttons">
                  <button
                    type="button"
                    className="btn btn-warning"
                    onClick={() => handleAction('request_revision')}
                    disabled={isSubmittingFeedback}
                  >
                    {isSubmittingFeedback ? 'Saving...' : '⚠️ Request Revision'}
                  </button>

                  <button
                    type="button"
                    className="btn btn-success"
                    onClick={() => handleAction('approve')}
                    disabled={isSubmittingFeedback}
                  >
                    {isSubmittingFeedback ? 'Saving...' : '✅ Approve Submission'}
                  </button>

                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={handleCloseReview}
                    disabled={isSubmittingFeedback}
                  >
                    Cancel
                  </button>
                </div>
              </div>

              {/* Attempt History Section - Guarantee Immutable History */}
              {activeReviewSubmission.attempts && activeReviewSubmission.attempts.length > 0 && (
                <div className="attempts-history-section">
                  <h4 className="attempts-history-heading">Previous Attempts & Feedback History</h4>
                  <div className="attempts-list">
                    {activeReviewSubmission.attempts.map((att) => (
                      <div key={att.attemptNumber} className={`attempt-card attempt-status-${att.status}`}>
                        <div className="attempt-card-header">
                          <span className="attempt-number-badge">Attempt #{att.attemptNumber}</span>
                          <span className="attempt-time">Submitted {formatTimestamp(att.submittedAt)}</span>
                          <span className={`attempt-status-tag tag-${att.status}`}>{att.status}</span>
                        </div>

                        <div className="attempt-submission-content">
                          <strong>Submission: </strong>{att.submissionText}
                        </div>

                        {att.professorComments && (
                          <div className="attempt-feedback-box">
                            <div className="feedback-box-header">
                              <span>Comments: "{att.professorComments}"</span>
                              {att.academicMarks !== null && att.academicMarks !== undefined && (
                                <span className="feedback-marks-badge">Marks: {att.academicMarks}</span>
                              )}
                            </div>
                            {att.reviewedAt && (
                              <div className="feedback-time">Evaluated on {formatTimestamp(att.reviewedAt)}</div>
                            )}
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
      )}
    </section>
  );
}

export default ProfessorDashboard;
