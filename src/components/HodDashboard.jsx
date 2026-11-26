// HodDashboard.jsx - Head of Department approval queue for final authorization of professor-approved submissions
import React, { useState, useEffect } from 'react';
import { fetchHodSubmissionsApi, approveHodSubmissionApi } from '../api';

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

function HodDashboard({ onToast }) {
  const [submissions, setSubmissions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterTab, setFilterTab] = useState('pending_hod'); // 'pending_hod' | 'approved_hod' | 'all'
  const [activeSubmission, setActiveSubmission] = useState(null);
  const [hodRemarks, setHodRemarks] = useState('');
  const [isApproving, setIsApproving] = useState(false);
  const [approvalError, setApprovalError] = useState('');

  // Refreshes departmental submissions from backend API when user manually clicks refresh.
  const handleRefresh = async () => {
    setIsLoading(true);
    try {
      const data = await fetchHodSubmissionsApi();
      setSubmissions(data);
    } catch (err) {
      console.error('Failed to refresh HOD submissions:', err);
      if (onToast) {
        onToast('Failed to load department submissions.', 'warning');
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    // Fetches initial departmental submissions for HOD on mount.
    const fetchInitial = async () => {
      try {
        const data = await fetchHodSubmissionsApi();
        if (isMounted) {
          setSubmissions(data);
        }
      } catch (err) {
        if (isMounted) {
          console.error('Failed to load HOD submissions:', err);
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

  // Opens approval modal for a selected submission.
  const handleOpenApproval = (sub) => {
    setActiveSubmission(sub);
    setHodRemarks(sub.hodRemarks || 'Department approval granted. Academic evaluation confirmed.');
    setApprovalError('');
  };

  // Closes the approval modal and resets input state.
  const handleCloseApproval = () => {
    setActiveSubmission(null);
    setHodRemarks('');
    setApprovalError('');
  };

  // Grants final department-level approval for the active submission.
  const handleGrantApproval = async () => {
    setIsApproving(true);
    setApprovalError('');

    try {
      const subId = activeSubmission.id || activeSubmission._id;
      const updated = await approveHodSubmissionApi(subId, {
        remarks: hodRemarks.trim(),
      });

      setSubmissions((prev) =>
        prev.map((item) => {
          const currentId = item.id || item._id;
          if (currentId === subId) {
            return updated;
          }
          return item;
        })
      );

      if (onToast) {
        onToast(`Final approval granted for ${activeSubmission.studentName}'s assignment!`, 'success');
      }

      handleCloseApproval();
    } catch (err) {
      console.error('HOD approval error:', err);
      setApprovalError(err.message || 'Failed to grant approval.');
    } finally {
      setIsApproving(false);
    }
  };

  // Filters submissions based on active HOD navigation tab.
  const getFilteredSubmissions = () => {
    return submissions.filter((sub) => {
      if (filterTab === 'pending_hod') {
        return sub.status === 'approved_by_professor';
      }
      if (filterTab === 'approved_hod') {
        return sub.status === 'approved_by_hod';
      }
      return true;
    });
  };

  const filteredList = getFilteredSubmissions();

  const countPending = submissions.filter((s) => s.status === 'approved_by_professor').length;
  const countApproved = submissions.filter((s) => s.status === 'approved_by_hod').length;

  return (
    <section className="hod-dashboard-section">
      <div className="section-header-row">
        <div>
          <h2 className="section-heading">🏛️ Head of Department (HOD) Approval Queue</h2>
          <p className="section-subheading">
            Oversee department assignment workflow and grant final authorization to submissions evaluated by professors.
          </p>
        </div>
        <button type="button" className="btn btn-sm btn-outline" onClick={handleRefresh} disabled={isLoading}>
          🔄 Refresh Queue
        </button>
      </div>

      {/* Metric Cards Row */}
      <div className="stats-grid">
        <div
          className={`stat-card ${filterTab === 'pending_hod' ? 'active-stat-card' : ''}`}
          onClick={() => setFilterTab('pending_hod')}
        >
          <div className="stat-header">
            <span className="stat-label">Awaiting Final Approval</span>
            <span className="stat-badge badge-warning">Final Gate</span>
          </div>
          <div className="stat-body">
            <span className="stat-value">{countPending}</span>
            <span className="stat-hint">Approved by professor</span>
          </div>
        </div>

        <div
          className={`stat-card ${filterTab === 'approved_hod' ? 'active-stat-card' : ''}`}
          onClick={() => setFilterTab('approved_hod')}
        >
          <div className="stat-header">
            <span className="stat-label">Final Approvals Completed</span>
            <span className="stat-badge badge-success">Archived</span>
          </div>
          <div className="stat-body">
            <span className="stat-value">{countApproved}</span>
            <span className="stat-hint">Authorized by HOD</span>
          </div>
        </div>

        <div
          className={`stat-card ${filterTab === 'all' ? 'active-stat-card' : ''}`}
          onClick={() => setFilterTab('all')}
        >
          <div className="stat-header">
            <span className="stat-label">Total Dept Queue</span>
            <span className="stat-badge badge-info">Registry</span>
          </div>
          <div className="stat-body">
            <span className="stat-value">{submissions.length}</span>
            <span className="stat-hint">All department records</span>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="sub-filter-tabs">
        <button
          type="button"
          className={`sub-tab-btn ${filterTab === 'pending_hod' ? 'active' : ''}`}
          onClick={() => setFilterTab('pending_hod')}
        >
          🕒 Awaiting Final Approval ({countPending})
        </button>
        <button
          type="button"
          className={`sub-tab-btn ${filterTab === 'approved_hod' ? 'active' : ''}`}
          onClick={() => setFilterTab('approved_hod')}
        >
          🏛️ Approved by HOD ({countApproved})
        </button>
        <button
          type="button"
          className={`sub-tab-btn ${filterTab === 'all' ? 'active' : ''}`}
          onClick={() => setFilterTab('all')}
        >
          📋 All ({submissions.length})
        </button>
      </div>

      {/* Submissions List */}
      <div className="submissions-container">
        {isLoading ? (
          <div className="empty-state">
            <p className="empty-title">Loading departmental queue...</p>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="empty-state">
            <p className="empty-title">No submissions in queue</p>
            <p className="empty-desc">
              {filterTab === 'pending_hod'
                ? 'All professor-approved submissions have received final HOD approval!'
                : 'No submission records match the selected filter.'}
            </p>
          </div>
        ) : (
          <div className="submissions-card-list">
            {filteredList.map((sub) => {
              const subId = sub.id || sub._id;
              const isPendingHod = sub.status === 'approved_by_professor';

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
                        {sub.status === 'approved_by_professor' && '✅ Professor Approved — Needs HOD Signoff'}
                        {sub.status === 'approved_by_hod' && '🏛️ Final HOD Approved'}
                      </span>
                      <span className="submission-timestamp">
                        Evaluated: {formatTimestamp(sub.reviewedAt || sub.updatedAt)}
                      </span>
                    </div>

                    <div className="submission-actions-col">
                      <button
                        type="button"
                        className={`btn btn-sm ${isPendingHod ? 'btn-success' : 'btn-outline'}`}
                        onClick={() => handleOpenApproval(sub)}
                      >
                        {isPendingHod ? '🏛️ Review & Final Approve' : '📄 View Approval'}
                      </button>
                    </div>
                  </div>

                  {/* Professor Feedback Details */}
                  <div className="submission-comments-preview">
                    <strong>Evaluated by Prof: </strong>
                    <span>"{sub.professorComments || 'Approved by course instructor.'}"</span>
                    <span className="marks-pill">Academic Marks: {sub.academicMarks ?? 'N/A'} / 100</span>
                  </div>

                  {/* HOD Remarks If Already Approved */}
                  {sub.hodRemarks && (
                    <div className="submission-hod-preview">
                      <strong>🏛️ HOD Remarks: </strong>"{sub.hodRemarks}"
                      {sub.hodApprovedAt && (
                        <span className="hod-time-pill">Authorized on {formatTimestamp(sub.hodApprovedAt)}</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* HOD Approval Modal */}
      {activeSubmission && (
        <div className="modal-overlay" onClick={handleCloseApproval} role="dialog" aria-modal="true">
          <div className="modal-card review-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div className="modal-pretitle">Department Final Authorization</div>
                <h3 className="modal-title">
                  {activeSubmission.taskTitle} — {activeSubmission.studentName}
                </h3>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={handleCloseApproval}
                aria-label="Close dialog"
              >
                ✕
              </button>
            </div>

            <div className="modal-body">
              {/* Submission Meta */}
              <div className="submission-meta-bar">
                <span>
                  👤 Student: <strong>{activeSubmission.studentName}</strong> ({activeSubmission.studentEmail})
                </span>
                <span>
                  👨‍🏫 Instructor: <strong>{activeSubmission.professorName || 'Professor'}</strong>
                </span>
                <span>
                  🎯 Marks: <strong>{activeSubmission.academicMarks ?? 'N/A'} / 100</strong>
                </span>
              </div>

              {/* Student Submission Text Display */}
              <div className="review-submission-box">
                <label className="form-label">
                  Student's Final Submission (Attempt #{activeSubmission.currentAttempt || 1})
                </label>
                <div className="submission-text-display">
                  {activeSubmission.submissionText}
                </div>
              </div>

              {/* Professor Feedback Box */}
              <div className="approved-alert-banner">
                <div className="approved-alert-title">
                  <span>👨‍🏫</span>
                  <strong>Professor Evaluation & Comments</strong>
                </div>
                <p className="approved-alert-comments">
                  "{activeSubmission.professorComments || 'Approved by professor.'}"
                </p>
                <p className="approved-alert-text">
                  Academic Marks Awarded: <strong>{activeSubmission.academicMarks ?? 'N/A'} / 100</strong>
                </p>
              </div>

              {/* Error Message */}
              {approvalError && (
                <div className="input-error-banner" role="alert">
                  ⚠️ {approvalError}
                </div>
              )}

              {/* HOD Action Form */}
              {activeSubmission.status === 'approved_by_professor' ? (
                <div className="review-form-section">
                  <div className="form-group">
                    <label className="form-label" htmlFor="hod-remarks">
                      HOD Approval Remarks / Authorization Notes
                    </label>
                    <textarea
                      id="hod-remarks"
                      className="submission-textarea"
                      rows={3}
                      placeholder="Enter official departmental approval remarks..."
                      value={hodRemarks}
                      onChange={(e) => setHodRemarks(e.target.value)}
                      disabled={isApproving}
                    />
                  </div>

                  <div className="review-action-buttons">
                    <button
                      type="button"
                      className="btn btn-success"
                      onClick={handleGrantApproval}
                      disabled={isApproving}
                    >
                      {isApproving ? 'Authorizing...' : '🏛️ Grant Final HOD Approval'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={handleCloseApproval}
                      disabled={isApproving}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="approved-alert-banner" style={{ background: '#ecfdf5', borderColor: '#a7f3d0' }}>
                  <div className="approved-alert-title" style={{ color: '#065f46' }}>
                    <span>🏛️</span>
                    <strong>Final Approval Already Granted</strong>
                  </div>
                  <p className="approved-alert-comments" style={{ color: '#047857' }}>
                    "{activeSubmission.hodRemarks || 'Department approval confirmed.'}"
                  </p>
                  <p className="approved-alert-text" style={{ color: '#065f46' }}>
                    Authorized at: {formatTimestamp(activeSubmission.hodApprovedAt)}
                  </p>
                </div>
              )}

              {/* Attempt History */}
              {activeSubmission.attempts && activeSubmission.attempts.length > 0 && (
                <div className="attempts-history-section">
                  <h4 className="attempts-history-heading">Complete Attempt & Evaluation History</h4>
                  <div className="attempts-list">
                    {activeSubmission.attempts.map((att) => (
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
                            <span>Prof Feedback: "{att.professorComments}" (Marks: {att.academicMarks ?? 'N/A'})</span>
                          </div>
                        )}
                        {att.hodRemarks && (
                          <div className="attempt-hod-box">
                            <span>HOD Remarks: "{att.hodRemarks}"</span>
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

export default HodDashboard;
