// Sidebar.jsx - Compact interactive navigation sidebar with status counts, role navigation, and quick tip
import React from 'react';

function Sidebar({
  currentFilter,
  onSelectFilter,
  counts,
  currentUser = null,
  activeView = 'tasks',
  onSelectView,
}) {
  const isFaculty = currentUser && (currentUser.role === 'professor' || currentUser.role === 'hod');
  const isHod = currentUser && currentUser.role === 'hod';

  const navItems = [
    { key: 'all', label: 'All Tasks', icon: '📋', count: counts.all || 0 },
    { key: 'pending', label: 'Pending', icon: '⏳', count: counts.pending || 0 },
    { key: 'completed', label: 'Completed', icon: '✅', count: counts.completed || 0 },
    { key: 'overdue', label: 'Overdue', icon: '⚠️', count: counts.overdue || 0 },
  ];

  // Renders a navigation button for filtering tasks by status.
  const renderNavItem = (item) => {
    const handleFilterClick = () => {
      if (onSelectView) {
        onSelectView('tasks');
      }
      onSelectFilter(item.key);
    };

    const isActive = activeView === 'tasks' && currentFilter === item.key;
    const isOverdueAlert = item.key === 'overdue' && item.count > 0;
    const buttonClass = `nav-btn ${isActive ? 'active' : ''} ${isOverdueAlert ? 'nav-btn-overdue has-overdue' : ''}`;

    return (
      <button
        key={item.key}
        type="button"
        className={buttonClass}
        onClick={handleFilterClick}
      >
        <span className="nav-btn-content">
          <span className="nav-icon">{item.icon}</span>
          <span>{item.label}</span>
        </span>
        <span className="nav-badge">{item.count}</span>
      </button>
    );
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <h2 className="sidebar-heading">Navigation</h2>
      </div>

      {/* Role Dashboard Switcher for Faculty & HOD */}
      {isFaculty && onSelectView && (
        <div className="sidebar-role-nav" style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginBottom: '8px' }}>
          <button
            type="button"
            className={`nav-btn ${activeView === 'tasks' ? 'active' : ''}`}
            onClick={() => onSelectView('tasks')}
          >
            <span className="nav-btn-content">
              <span className="nav-icon">📋</span>
              <span>Assignments</span>
            </span>
          </button>

          <button
            type="button"
            className={`nav-btn ${activeView === 'professor_dashboard' ? 'active' : ''}`}
            onClick={() => onSelectView('professor_dashboard')}
          >
            <span className="nav-btn-content">
              <span className="nav-icon">👨‍🏫</span>
              <span>Review Queue</span>
            </span>
          </button>

          {isHod && (
            <button
              type="button"
              className={`nav-btn ${activeView === 'hod_dashboard' ? 'active' : ''}`}
              onClick={() => onSelectView('hod_dashboard')}
            >
              <span className="nav-btn-content">
                <span className="nav-icon">🏛️</span>
                <span>HOD Approval</span>
              </span>
            </button>
          )}
        </div>
      )}

      <div className="sidebar-header" style={{ marginTop: isFaculty ? '4px' : '0' }}>
        <h2 className="sidebar-heading">Task Filters</h2>
      </div>

      <nav className="sidebar-nav">
        {navItems.map(renderNavItem)}
      </nav>

      <div className="sidebar-footer-card">
        <strong>⚡ Pro Tip</strong>
        Hit Enter to instantly add tasks. Click stat cards to quick-filter.
      </div>
    </aside>
  );
}

export default Sidebar;
