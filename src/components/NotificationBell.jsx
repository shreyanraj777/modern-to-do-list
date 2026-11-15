// NotificationBell.jsx - Header notification bell icon, unread counter, and dropdown panel
import React, { useState, useEffect, useRef } from 'react';

// Formats an ISO date into a compact relative or absolute timestamp string.
const formatNotificationTime = (dateValue) => {
  if (!dateValue) {
    return '';
  }

  const dateObj = new Date(dateValue);
  const now = new Date();
  const diffSeconds = Math.floor((now.getTime() - dateObj.getTime()) / 1000);

  if (diffSeconds < 60) {
    return 'Just now';
  }

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }

  return dateObj.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

function NotificationBell({
  notifications = [],
  unreadCount = 0,
  onMarkAsRead,
  onMarkAllAsRead,
  permissionStatus = 'default',
  onRequestPermission,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Toggles the visibility of the notification dropdown panel.
  const handleToggleDropdown = () => {
    setIsOpen((prev) => !prev);
  };

  // Closes the notification dropdown panel.
  const handleCloseDropdown = () => {
    setIsOpen(false);
  };

  // Listens for clicks outside the notification bell and dropdown to automatically close it.
  useEffect(() => {
    // Helper function to detect outside click events.
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Handles marking an individual notification item as read.
  const handleItemMarkRead = (id, event) => {
    event.stopPropagation();
    if (onMarkAsRead) {
      onMarkAsRead(id);
    }
  };

  // Handles marking all visible notifications as read.
  const handleMarkAllRead = () => {
    if (onMarkAllAsRead) {
      onMarkAllAsRead();
    }
  };

  // Renders a single notification record within the list.
  const renderNotificationItem = (item) => {
    const isUnread = !item.isRead;
    const timeFormatted = formatNotificationTime(item.createdAt);

    return (
      <li
        key={item.id || item._id}
        className={`notification-item ${isUnread ? 'unread' : ''}`}
      >
        <span className="notification-icon-wrap" aria-hidden="true">
          🔔
        </span>

        <div className="notification-content">
          <span className="notification-task-title" title={item.taskTitle}>
            {item.taskTitle}
          </span>
          <p className="notification-message">
            {item.message}
          </p>
          <div className="notification-time-meta">
            {isUnread && <span className="notification-unread-dot" title="Unread" />}
            <span>{timeFormatted}</span>
            <span>•</span>
            <span>{item.reminderMinutes}m Reminder</span>
          </div>
        </div>

        <div className="notification-item-actions">
          {isUnread && (
            <button
              type="button"
              className="notification-read-check-btn"
              onClick={(e) => handleItemMarkRead(item.id || item._id, e)}
              title="Mark as read"
            >
              ✓
            </button>
          )}
        </div>
      </li>
    );
  };

  return (
    <div className="notification-bell-wrap" ref={dropdownRef}>
      <button
        type="button"
        className="notification-bell-btn"
        onClick={handleToggleDropdown}
        aria-label="View notifications"
        title="Task Reminders"
      >
        <span>🔔</span>
        {unreadCount > 0 && (
          <span className="notification-badge" title={`${unreadCount} unread reminders`}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="notification-dropdown" role="dialog" aria-label="Notifications Panel">
          <div className="notification-header">
            <span className="notification-header-title">
              <span>🔔</span>
              <span>Reminders</span>
              {unreadCount > 0 && (
                <span className="badge priority-high" style={{ fontSize: '0.65rem' }}>
                  {unreadCount} new
                </span>
              )}
            </span>

            <div className="notification-actions-top">
              {unreadCount > 0 && (
                <button
                  type="button"
                  className="notification-link-btn"
                  onClick={handleMarkAllRead}
                >
                  Mark all read
                </button>
              )}
              <button
                type="button"
                className="notification-link-btn"
                onClick={handleCloseDropdown}
                title="Close"
              >
                ✕
              </button>
            </div>
          </div>

          {/* User Interaction Banner for Browser Notification Permission */}
          {permissionStatus === 'default' && onRequestPermission && (
            <div className="notification-permission-banner">
              <span>Allow desktop alerts to receive deadline reminders in your browser.</span>
              <button
                type="button"
                className="notification-permission-btn"
                onClick={onRequestPermission}
              >
                Enable Desktop Alerts
              </button>
            </div>
          )}

          {permissionStatus === 'denied' && (
            <div className="notification-denied-note">
              Desktop notifications blocked by browser. In-app reminders will still appear here.
            </div>
          )}

          {notifications.length === 0 ? (
            <div className="notification-empty-state">
              <p>No reminders yet.</p>
              <p style={{ marginTop: '4px', fontSize: '0.7rem' }}>
                You will be reminded 15 or 30 minutes before your task deadlines.
              </p>
            </div>
          ) : (
            <ul className="notification-list">
              {notifications.map(renderNotificationItem)}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default NotificationBell;

