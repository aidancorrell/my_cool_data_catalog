// src/components/Layout.jsx
import React from "react";
import Sidebar from "./Sidebar";

const Layout = ({ children, title, subtitle, actions }) => {
  return (
    <div
      className="flex h-screen overflow-hidden"
      style={{ background: 'var(--color-bg-primary)' }}
    >
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex flex-col flex-1 overflow-hidden">
        {/* Page Header - only render if title provided */}
        {title && (
          <header
            className="flex items-center justify-between px-8 py-5 animate-fade-in"
            style={{
              background: 'var(--color-bg-secondary)',
              borderBottom: '1px solid var(--color-border)',
            }}
          >
            <div>
              <h1
                className="text-xl font-semibold tracking-tight"
                style={{ color: 'var(--color-text-primary)' }}
              >
                {title}
              </h1>
              {subtitle && (
                <p
                  className="text-sm mt-0.5"
                  style={{ color: 'var(--color-text-tertiary)' }}
                >
                  {subtitle}
                </p>
              )}
            </div>
            {actions && (
              <div className="flex items-center gap-3">
                {actions}
              </div>
            )}
          </header>
        )}

        {/* Scrollable Content */}
        <main
          className="flex-1 overflow-y-auto"
          style={{ background: 'var(--color-bg-primary)' }}
        >
          <div className="animate-fade-in">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};

export default Layout;
