// src/pages/CrossPlatformLineagePage.jsx
// Full cross-platform lineage visualization page

import React from 'react';
import Layout from '../components/Layout';
import CrossPlatformLineage from '../components/CrossPlatformLineage';
import { FaProjectDiagram, FaLayerGroup } from 'react-icons/fa';

const CrossPlatformLineagePage = () => {
  return (
    <Layout>
      <div className="p-6 lg:p-8 animate-fade-in">
        {/* Page Header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <div
              className="flex items-center justify-center w-10 h-10 rounded-xl"
              style={{
                background: 'linear-gradient(135deg, #22c55e 0%, #3b82f6 50%, #f59e0b 100%)',
                boxShadow: 'var(--shadow-glow)',
              }}
            >
              <FaProjectDiagram className="text-white" size={18} />
            </div>
            <div>
              <h1
                className="text-2xl font-semibold tracking-tight"
                style={{ color: 'var(--color-text-primary)' }}
              >
                Cross-Platform Lineage
              </h1>
              <p
                className="text-sm"
                style={{ color: 'var(--color-text-tertiary)' }}
              >
                Visualize data flow across all platforms and systems
              </p>
            </div>
          </div>
        </div>

        {/* Info Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 animate-slide-up">
          <div
            className="p-4 rounded-xl"
            style={{
              background: 'rgba(34, 197, 94, 0.1)',
              border: '1px solid rgba(34, 197, 94, 0.2)',
            }}
          >
            <div className="flex items-center gap-2 mb-1">
              <div
                className="w-2 h-2 rounded-full"
                style={{ background: '#22c55e' }}
              />
              <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#22c55e' }}>
                Sources
              </span>
            </div>
            <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
              Raw data from databases, data lakes, APIs, and streaming systems
            </p>
          </div>

          <div
            className="p-4 rounded-xl"
            style={{
              background: 'rgba(59, 130, 246, 0.1)',
              border: '1px solid rgba(59, 130, 246, 0.2)',
            }}
          >
            <div className="flex items-center gap-2 mb-1">
              <div
                className="w-2 h-2 rounded-full"
                style={{ background: '#3b82f6' }}
              />
              <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#3b82f6' }}>
                Transformations
              </span>
            </div>
            <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
              dbt models, SQLMesh, Dataform, and other transformation layers
            </p>
          </div>

          <div
            className="p-4 rounded-xl"
            style={{
              background: 'rgba(245, 158, 11, 0.1)',
              border: '1px solid rgba(245, 158, 11, 0.2)',
            }}
          >
            <div className="flex items-center gap-2 mb-1">
              <div
                className="w-2 h-2 rounded-full"
                style={{ background: '#f59e0b' }}
              />
              <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#f59e0b' }}>
                Exposures
              </span>
            </div>
            <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
              BI tools, dashboards, reports, notebooks, and applications
            </p>
          </div>
        </div>

        {/* Lineage Graph Container */}
        <div
          className="animate-slide-up stagger-2"
          style={{
            background: 'var(--color-bg-secondary)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)',
            overflow: 'hidden',
          }}
        >
          <CrossPlatformLineage height="700px" />
        </div>

        {/* Help Text */}
        <div className="mt-4 flex items-center gap-2">
          <FaLayerGroup size={12} style={{ color: 'var(--color-text-muted)' }} />
          <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
            Click on any node to see details and explore upstream/downstream dependencies. Use filters to focus on specific layers.
          </p>
        </div>
      </div>
    </Layout>
  );
};

export default CrossPlatformLineagePage;
