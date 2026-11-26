// src/api.js - Frontend HTTP client for calling backend REST API endpoints with cookie authentication
const API_BASE = '/api';

// Helper function to safely parse error response JSON.
const parseErrorJson = async (response) => {
  try {
    const data = await response.json();
    return data;
  } catch {
    return {};
  }
};

// ==========================================
// AUTHENTICATION API METHODS
// ==========================================

// Registers a new user account and requests email verification OTP.
export const registerApi = async (userData) => {
  const response = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(userData),
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    const err = new Error(errorData.error || 'Registration failed');
    err.code = errorData.code;
    throw err;
  }

  const data = await response.json();
  return data;
};

// Authenticates user credentials and triggers login OTP email dispatch.
export const loginApi = async (credentials) => {
  const response = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(credentials),
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    const err = new Error(errorData.error || 'Login failed');
    err.code = errorData.code;
    throw err;
  }

  const data = await response.json();
  return data;
};

// Verifies the 6-digit OTP code on the backend server to activate account or complete login.
export const verifyOtpApi = async (otpData) => {
  const response = await fetch(`${API_BASE}/auth/verify-otp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(otpData),
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    throw new Error(errorData.error || 'Verification failed');
  }

  const data = await response.json();
  return data;
};

// Requests a fresh OTP code respecting backend 60-second cooldown policy.
export const resendOtpApi = async (resendData) => {
  const response = await fetch(`${API_BASE}/auth/resend-otp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(resendData),
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    const err = new Error(errorData.error || 'Failed to resend code');
    err.code = errorData.code;
    throw err;
  }

  const data = await response.json();
  return data;
};

// Logs out the user on the backend and clears session cookies.
export const logoutApi = async () => {
  const response = await fetch(`${API_BASE}/auth/logout`, {
    method: 'POST',
    credentials: 'include',
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    throw new Error(errorData.error || 'Logout failed');
  }

  const data = await response.json();
  return data;
};

// Fetches the currently authenticated user session details from the backend.
export const fetchCurrentUserApi = async () => {
  const response = await fetch(`${API_BASE}/auth/me`, {
    method: 'GET',
    credentials: 'include',
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    const authError = new Error(errorData.error || 'Not authenticated');
    authError.status = response.status;
    throw authError;
  }

  const data = await response.json();
  return data;
};

// ==========================================
// TASK & DASHBOARD API METHODS
// ==========================================

// Fetches the list of all tasks belonging to the authenticated user from the backend.
export const fetchTasksApi = async () => {
  const response = await fetch(`${API_BASE}/tasks`, {
    method: 'GET',
    credentials: 'include',
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    throw new Error(errorData.error || 'Failed to fetch tasks from server');
  }

  const data = await response.json();
  return data;
};

// Fetches aggregated dashboard statistics from the backend.
export const fetchStatsApi = async () => {
  const response = await fetch(`${API_BASE}/stats`, {
    method: 'GET',
    credentials: 'include',
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    throw new Error(errorData.error || 'Failed to fetch stats from server');
  }

  const data = await response.json();
  return data;
};

// Creates a new task on the backend server for the authenticated user.
export const createTaskApi = async (taskData) => {
  const response = await fetch(`${API_BASE}/tasks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(taskData),
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    throw new Error(errorData.error || 'Failed to create task');
  }

  const data = await response.json();
  return data;
};

// Updates an existing task on the backend server.
export const updateTaskApi = async (id, taskData) => {
  const response = await fetch(`${API_BASE}/tasks/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(taskData),
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    throw new Error(errorData.error || 'Failed to update task');
  }

  const data = await response.json();
  return data;
};

// Toggles completion status of a task on the backend.
export const toggleTaskCompleteApi = async (id) => {
  const response = await fetch(`${API_BASE}/tasks/${id}/toggle`, {
    method: 'PATCH',
    credentials: 'include',
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    throw new Error(errorData.error || 'Failed to toggle task');
  }

  const data = await response.json();
  return data;
};

// Deletes a task by ID on the backend server.
export const deleteTaskApi = async (id) => {
  const response = await fetch(`${API_BASE}/tasks/${id}`, {
    method: 'DELETE',
    credentials: 'include',
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    throw new Error(errorData.error || 'Failed to delete task');
  }

  const data = await response.json();
  return data;
};

// ==========================================
// NOTIFICATIONS API METHODS
// ==========================================

// Fetches all notifications and unread count for the authenticated user.
export const fetchNotificationsApi = async () => {
  const response = await fetch(`${API_BASE}/notifications`, {
    method: 'GET',
    credentials: 'include',
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    throw new Error(errorData.error || 'Failed to fetch notifications');
  }

  const data = await response.json();
  return data;
};

// Marks a single notification as read on the backend server.
export const markNotificationReadApi = async (id) => {
  const response = await fetch(`${API_BASE}/notifications/${id}/read`, {
    method: 'PATCH',
    credentials: 'include',
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    throw new Error(errorData.error || 'Failed to mark notification as read');
  }

  const data = await response.json();
  return data;
};

// Marks all notifications for the authenticated user as read.
export const markAllNotificationsReadApi = async () => {
  const response = await fetch(`${API_BASE}/notifications/read-all`, {
    method: 'PATCH',
    credentials: 'include',
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    throw new Error(errorData.error || 'Failed to mark all notifications as read');
  }

  const data = await response.json();
  return data;
};

// ==========================================
// SUBMISSIONS & PROFESSOR FEEDBACK API METHODS
// ==========================================

// Submits an initial student assignment or uploads a revised attempt.
export const submitAssignmentApi = async (taskId, submissionData) => {
  const response = await fetch(`${API_BASE}/submissions/${taskId}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(submissionData),
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    throw new Error(errorData.error || 'Failed to submit assignment');
  }

  const data = await response.json();
  return data;
};

// Fetches all submissions belonging to the authenticated student.
export const fetchMySubmissionsApi = async () => {
  const response = await fetch(`${API_BASE}/submissions/my`, {
    method: 'GET',
    credentials: 'include',
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    throw new Error(errorData.error || 'Failed to fetch student submissions');
  }

  const data = await response.json();
  return data;
};

// Fetches the submission and attempt history for a specific task.
export const fetchTaskSubmissionApi = async (taskId) => {
  const response = await fetch(`${API_BASE}/submissions/task/${taskId}`, {
    method: 'GET',
    credentials: 'include',
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    throw new Error(errorData.error || 'Failed to fetch task submission');
  }

  const data = await response.json();
  return data;
};

// Fetches department submissions for professor review, optionally filtered by status.
export const fetchProfessorSubmissionsApi = async (status = '') => {
  const queryParam = status ? `?status=${encodeURIComponent(status)}` : '';
  const response = await fetch(`${API_BASE}/submissions/professor${queryParam}`, {
    method: 'GET',
    credentials: 'include',
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    throw new Error(errorData.error || 'Failed to fetch professor review submissions');
  }

  const data = await response.json();
  return data;
};

// Submits professor feedback comments, marks, and revision/approval decision.
export const submitProfessorFeedbackApi = async (submissionId, feedbackData) => {
  const response = await fetch(`${API_BASE}/submissions/${submissionId}/feedback`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(feedbackData),
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    throw new Error(errorData.error || 'Failed to submit professor feedback');
  }

  const data = await response.json();
  return data;
};

// Fetches professor-approved submissions awaiting final HOD approval.
export const fetchHodSubmissionsApi = async () => {
  const response = await fetch(`${API_BASE}/submissions/hod`, {
    method: 'GET',
    credentials: 'include',
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    throw new Error(errorData.error || 'Failed to fetch HOD approval submissions');
  }

  const data = await response.json();
  return data;
};

// Grants final HOD approval for a professor-approved submission.
export const approveHodSubmissionApi = async (submissionId, remarksData) => {
  const response = await fetch(`${API_BASE}/submissions/${submissionId}/hod-approve`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(remarksData || {}),
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    throw new Error(errorData.error || 'Failed to record HOD approval');
  }

  const data = await response.json();
  return data;
};

// ==========================================
// FORGOT PASSWORD API METHODS
// ==========================================

// Sends a password reset OTP to the user's registered email address.
export const forgotPasswordApi = async (data) => {
  const response = await fetch(`${API_BASE}/auth/forgot-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    const err = new Error(errorData.error || 'Failed to send reset code');
    err.code = errorData.code;
    throw err;
  }

  const responseData = await response.json();
  return responseData;
};

// Verifies OTP and sets a new password for the user's account.
export const resetPasswordApi = async (data) => {
  const response = await fetch(`${API_BASE}/auth/reset-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await parseErrorJson(response);
    throw new Error(errorData.error || 'Failed to reset password');
  }

  const responseData = await response.json();
  return responseData;
};
