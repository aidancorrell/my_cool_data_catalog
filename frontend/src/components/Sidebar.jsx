// src/components/Sidebar.jsx
import React, { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  FaProjectDiagram,
  FaSearch,
  FaDatabase,
  FaChevronLeft,
  FaChevronRight,
  FaLayerGroup,
  FaPlug,
  FaCubes,
  FaChartLine,
} from "react-icons/fa";

const Sidebar = () => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const location = useLocation();

  // Navigation sections with grouped items
  const navSections = [
    {
      label: "Discover",
      items: [
        {
          name: "Assets",
          to: "/assets",
          icon: FaCubes,
          description: "Browse all data assets",
        },
        {
          name: "Models",
          to: "/model-search/",
          icon: FaSearch,
          description: "Search dbt models",
        },
      ],
    },
    {
      label: "Lineage",
      items: [
        {
          name: "Cross-Platform",
          to: "/cross-platform-lineage",
          icon: FaLayerGroup,
          description: "Full data flow",
        },
        {
          name: "Model Lineage",
          to: "/lineage",
          icon: FaProjectDiagram,
          description: "dbt model flow",
        },
      ],
    },
    {
      label: "Settings",
      items: [
        {
          name: "Connectors",
          to: "/connectors",
          icon: FaPlug,
          description: "Manage integrations",
        },
      ],
    },
  ];

  // Flattened list for backward compatibility
  const menuItems = navSections.flatMap((section) => section.items);

  return (
    <aside
      className={`
        relative flex flex-col h-screen
        transition-all duration-300 ease-out
        ${isCollapsed ? 'w-[72px]' : 'w-[260px]'}
      `}
      style={{
        background: 'var(--color-bg-secondary)',
        borderRight: '1px solid var(--color-border)',
      }}
    >
      {/* Logo Section */}
      <div
        className={`
          flex items-center h-16 px-5
          transition-all duration-300
          ${isCollapsed ? 'justify-center' : 'justify-between'}
        `}
        style={{ borderBottom: '1px solid var(--color-border)' }}
      >
        <div className={`flex items-center gap-3 ${isCollapsed ? 'justify-center' : ''}`}>
          <div
            className="flex items-center justify-center w-9 h-9 rounded-lg"
            style={{
              background: 'linear-gradient(135deg, var(--color-accent) 0%, #6366f1 100%)',
              boxShadow: 'var(--shadow-glow)'
            }}
          >
            <FaDatabase className="text-white" size={16} />
          </div>
          {!isCollapsed && (
            <div className="animate-fade-in">
              <span
                className="text-sm font-semibold tracking-tight"
                style={{ color: 'var(--color-text-primary)' }}
              >
                Data Catalog
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Navigation Items */}
      <nav className={`flex-1 overflow-y-auto ${isCollapsed ? 'px-3 pt-4' : 'px-3 pt-2'}`}>
        {navSections.map((section, sectionIndex) => (
          <div key={section.label} className={sectionIndex > 0 ? 'mt-4' : ''}>
            {/* Section Label */}
            {!isCollapsed && (
              <div className="px-2 pt-4 pb-2 animate-fade-in">
                <span
                  className="text-xs font-medium uppercase tracking-wider"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  {section.label}
                </span>
              </div>
            )}

            {/* Section Divider for collapsed state */}
            {isCollapsed && sectionIndex > 0 && (
              <div
                className="mx-2 my-3"
                style={{ borderTop: '1px solid var(--color-border)' }}
              />
            )}

            {/* Section Items */}
            <ul className="space-y-1">
              {section.items.map((item, index) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.to ||
                  location.pathname.startsWith(item.to + '/') ||
                  (item.to === '/assets' && location.pathname === '/');

                return (
                  <li
                    key={item.name}
                    className="animate-slide-in"
                    style={{ animationDelay: `${(sectionIndex * 3 + index) * 50}ms` }}
                  >
                    <NavLink
                      to={item.to}
                      className={`
                        group flex items-center gap-3 px-3 py-2.5 rounded-lg
                        transition-all duration-200
                        ${isCollapsed ? 'justify-center' : ''}
                      `}
                      style={{
                        background: isActive ? 'var(--color-accent-muted)' : 'transparent',
                        color: isActive ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                      }}
                      onMouseEnter={(e) => {
                        if (!isActive) {
                          e.currentTarget.style.background = 'var(--color-surface-hover)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isActive) {
                          e.currentTarget.style.background = 'transparent';
                        }
                      }}
                      title={isCollapsed ? item.name : undefined}
                    >
                      <span
                        className={`
                          flex items-center justify-center w-8 h-8 rounded-md
                          transition-all duration-200
                        `}
                        style={{
                          background: isActive ? 'var(--color-accent)' : 'var(--color-surface)',
                          color: isActive ? 'white' : 'inherit',
                        }}
                      >
                        <Icon size={16} />
                      </span>
                      {!isCollapsed && (
                        <div className="flex flex-col animate-fade-in">
                          <span
                            className="text-sm font-medium"
                            style={{ color: isActive ? 'var(--color-accent)' : 'var(--color-text-primary)' }}
                          >
                            {item.name}
                          </span>
                          <span
                            className="text-xs"
                            style={{ color: 'var(--color-text-muted)' }}
                          >
                            {item.description}
                          </span>
                        </div>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Collapse Toggle */}
      <div
        className="p-3"
        style={{ borderTop: '1px solid var(--color-border)' }}
      >
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className={`
            flex items-center gap-2 w-full px-3 py-2.5 rounded-lg
            transition-all duration-200
            ${isCollapsed ? 'justify-center' : ''}
          `}
          style={{
            background: 'transparent',
            color: 'var(--color-text-tertiary)',
            border: 'none',
            cursor: 'pointer',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--color-surface-hover)';
            e.currentTarget.style.color = 'var(--color-text-secondary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'transparent';
            e.currentTarget.style.color = 'var(--color-text-tertiary)';
          }}
        >
          {isCollapsed ? (
            <FaChevronRight size={14} />
          ) : (
            <>
              <FaChevronLeft size={14} />
              <span className="text-sm">Collapse</span>
            </>
          )}
        </button>
      </div>

      {/* Version Badge */}
      {!isCollapsed && (
        <div
          className="px-5 pb-4 animate-fade-in"
        >
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-lg"
            style={{ background: 'var(--color-surface)' }}
          >
            <div
              className="w-2 h-2 rounded-full animate-pulse"
              style={{ background: 'var(--color-success)' }}
            />
            <span
              className="text-xs"
              style={{ color: 'var(--color-text-muted)' }}
            >
              v2.0.0
            </span>
          </div>
        </div>
      )}
    </aside>
  );
};

export default Sidebar;
