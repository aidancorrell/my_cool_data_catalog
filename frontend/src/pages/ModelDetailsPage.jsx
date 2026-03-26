import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import SyntaxHighlighter from "react-syntax-highlighter";
import { atomOneDark } from "react-syntax-highlighter/dist/esm/styles/hljs";
import Layout from "../components/Layout";
import { FaTable, FaCode, FaColumns, FaArrowLeft, FaDatabase, FaTags, FaKey, FaProjectDiagram } from "react-icons/fa";
import { PlatformBadge } from "../components/PlatformIcon";
import { LayerBadge, MaterializationBadge } from "../components/AssetBadges";

const ModelDetails = () => {
  const { modelName } = useParams();
  const navigate = useNavigate();
  const [modelData, setModelData] = useState(null);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('columns');

  useEffect(() => {
    if (modelName) {
      fetch(`http://127.0.0.1:3000/model_docs/${modelName}`)
        .then((response) => {
          if (!response.ok) {
            throw new Error(`Failed to fetch model details: ${response.status}`);
          }
          return response.json();
        })
        .then((data) => {
          setModelData(data);
        })
        .catch((err) => {
          setError(err.message);
        });
    }
  }, [modelName]);

  if (error) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-full animate-fade-in">
          <div
            className="flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
            style={{
              background: 'rgba(239, 68, 68, 0.15)',
              color: 'var(--color-error)',
            }}
          >
            <FaDatabase size={28} />
          </div>
          <p
            className="text-lg font-medium mb-1"
            style={{ color: 'var(--color-text-primary)' }}
          >
            Error loading model
          </p>
          <p
            className="text-sm mb-4"
            style={{ color: 'var(--color-text-tertiary)' }}
          >
            {error}
          </p>
          <button
            onClick={() => navigate('/model-search/')}
            className="btn-secondary"
          >
            <FaArrowLeft size={12} />
            Back to Search
          </button>
        </div>
      </Layout>
    );
  }

  if (!modelData) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-full animate-fade-in">
          <div
            className="w-10 h-10 rounded-full border-2 border-t-transparent animate-spin mb-4"
            style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }}
          />
          <p style={{ color: 'var(--color-text-tertiary)' }}>
            Loading model details...
          </p>
        </div>
      </Layout>
    );
  }

  const { general, columns, sql } = modelData;

  const getMaterializationStyle = (type) => {
    switch (type) {
      case 'table':
        return { bg: 'rgba(245, 158, 11, 0.15)', color: 'var(--color-warning)' };
      case 'view':
        return { bg: 'rgba(34, 197, 94, 0.15)', color: 'var(--color-success)' };
      case 'incremental':
        return { bg: 'rgba(239, 68, 68, 0.15)', color: 'var(--color-error)' };
      case 'ephemeral':
        return { bg: 'var(--color-accent-muted)', color: 'var(--color-accent)' };
      default:
        return { bg: 'var(--color-surface)', color: 'var(--color-text-tertiary)' };
    }
  };

  const matStyle = getMaterializationStyle(general.materialized);

  const tabs = [
    { id: 'columns', label: 'Columns', icon: FaColumns, count: columns.length },
    { id: 'sql', label: 'SQL Code', icon: FaCode },
    { id: 'lineage', label: 'Lineage', icon: FaProjectDiagram },
  ];

  return (
    <Layout>
      <div className="p-6 lg:p-8 animate-fade-in">
        {/* Back Button */}
        <button
          onClick={() => navigate('/model-search/')}
          className="flex items-center gap-2 mb-6 px-3 py-2 rounded-lg transition-all duration-200"
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--color-text-tertiary)',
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
          <FaArrowLeft size={12} />
          <span className="text-sm">Back to Search</span>
        </button>

        {/* Header Card */}
        <div
          className="p-6 mb-6 animate-slide-up"
          style={{
            background: 'var(--color-bg-secondary)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)',
          }}
        >
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-4">
              <div
                className="flex items-center justify-center w-12 h-12 rounded-xl flex-shrink-0"
                style={{
                  background: 'linear-gradient(135deg, var(--color-accent) 0%, #6366f1 100%)',
                  boxShadow: 'var(--shadow-glow)',
                }}
              >
                <FaTable className="text-white" size={20} />
              </div>
              <div>
                <h1
                  className="text-2xl font-semibold tracking-tight mb-1"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  {general.name || modelName}
                </h1>
                <p
                  className="text-sm mb-3"
                  style={{ color: 'var(--color-text-tertiary)' }}
                >
                  {general.description || "No description available"}
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  <PlatformBadge platform="dbt" size="sm" />
                  <LayerBadge layer="transformation" size="sm" />
                  <MaterializationBadge materialization={general.materialized} size="sm" />
                  <span
                    className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium"
                    style={{ background: 'var(--color-surface)', color: 'var(--color-text-secondary)' }}
                  >
                    {general.schema || "Unknown schema"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Metadata Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div
            className="p-4 rounded-xl animate-slide-up stagger-1"
            style={{
              background: 'var(--color-bg-secondary)',
              border: '1px solid var(--color-border)',
            }}
          >
            <div className="flex items-center gap-3 mb-2">
              <div
                className="flex items-center justify-center w-8 h-8 rounded-lg"
                style={{ background: 'var(--color-surface)' }}
              >
                <FaDatabase size={14} style={{ color: 'var(--color-text-muted)' }} />
              </div>
              <span
                className="text-xs font-medium uppercase tracking-wider"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Database
              </span>
            </div>
            <p
              className="text-sm font-medium truncate"
              style={{ color: 'var(--color-text-primary)' }}
            >
              {general.database || "N/A"}
            </p>
          </div>

          <div
            className="p-4 rounded-xl animate-slide-up stagger-2"
            style={{
              background: 'var(--color-bg-secondary)',
              border: '1px solid var(--color-border)',
            }}
          >
            <div className="flex items-center gap-3 mb-2">
              <div
                className="flex items-center justify-center w-8 h-8 rounded-lg"
                style={{ background: 'var(--color-surface)' }}
              >
                <FaKey size={14} style={{ color: 'var(--color-text-muted)' }} />
              </div>
              <span
                className="text-xs font-medium uppercase tracking-wider"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Primary Keys
              </span>
            </div>
            <p
              className="text-sm font-medium truncate"
              style={{ color: 'var(--color-text-primary)' }}
            >
              {general.primary_keys?.length > 0 ? general.primary_keys.join(", ") : "None defined"}
            </p>
          </div>

          <div
            className="p-4 rounded-xl animate-slide-up stagger-3"
            style={{
              background: 'var(--color-bg-secondary)',
              border: '1px solid var(--color-border)',
            }}
          >
            <div className="flex items-center gap-3 mb-2">
              <div
                className="flex items-center justify-center w-8 h-8 rounded-lg"
                style={{ background: 'var(--color-surface)' }}
              >
                <FaTags size={14} style={{ color: 'var(--color-text-muted)' }} />
              </div>
              <span
                className="text-xs font-medium uppercase tracking-wider"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Tags
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {general.tags?.length > 0 ? (
                general.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center px-2 py-0.5 rounded text-xs"
                    style={{
                      background: 'var(--color-accent-muted)',
                      color: 'var(--color-accent)',
                    }}
                  >
                    {tag}
                  </span>
                ))
              ) : (
                <span
                  className="text-sm"
                  style={{ color: 'var(--color-text-tertiary)' }}
                >
                  No tags
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div
          className="mb-6 animate-slide-up stagger-4"
          style={{
            background: 'var(--color-bg-secondary)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)',
            overflow: 'hidden',
          }}
        >
          {/* Tab Headers */}
          <div
            className="flex border-b"
            style={{ borderColor: 'var(--color-border)' }}
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;

              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className="flex items-center gap-2 px-5 py-3.5 transition-all duration-200"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    borderBottom: isActive ? '2px solid var(--color-accent)' : '2px solid transparent',
                    color: isActive ? 'var(--color-accent)' : 'var(--color-text-tertiary)',
                    cursor: 'pointer',
                    marginBottom: '-1px',
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) {
                      e.currentTarget.style.color = 'var(--color-text-secondary)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) {
                      e.currentTarget.style.color = 'var(--color-text-tertiary)';
                    }
                  }}
                >
                  <Icon size={14} />
                  <span className="text-sm font-medium">{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className="inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs"
                      style={{
                        background: isActive ? 'var(--color-accent-muted)' : 'var(--color-surface)',
                        color: isActive ? 'var(--color-accent)' : 'var(--color-text-muted)',
                      }}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab Content */}
          <div className="p-5">
            {activeTab === 'columns' && (
              <div className="animate-fade-in">
                {columns.length > 0 ? (
                  <div
                    className="rounded-lg overflow-hidden"
                    style={{ border: '1px solid var(--color-border)' }}
                  >
                    <table className="w-full">
                      <thead>
                        <tr style={{ background: 'var(--color-bg-tertiary)' }}>
                          <th
                            className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider"
                            style={{ color: 'var(--color-text-muted)', borderBottom: '1px solid var(--color-border)' }}
                          >
                            Name
                          </th>
                          <th
                            className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider"
                            style={{ color: 'var(--color-text-muted)', borderBottom: '1px solid var(--color-border)' }}
                          >
                            Type
                          </th>
                          <th
                            className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider"
                            style={{ color: 'var(--color-text-muted)', borderBottom: '1px solid var(--color-border)' }}
                          >
                            Description
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {columns.map((col, index) => (
                          <tr
                            key={index}
                            className="transition-colors duration-150"
                            style={{
                              borderBottom: index < columns.length - 1 ? '1px solid var(--color-border)' : 'none',
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = 'var(--color-surface-hover)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = 'transparent';
                            }}
                          >
                            <td className="px-4 py-3">
                              <span
                                className="text-sm font-medium"
                                style={{ color: 'var(--color-text-primary)' }}
                              >
                                {col.name}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono"
                                style={{
                                  background: 'var(--color-surface)',
                                  color: 'var(--color-text-secondary)',
                                }}
                              >
                                {col.type || "unknown"}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className="text-sm"
                                style={{ color: 'var(--color-text-tertiary)' }}
                              >
                                {col.description || "No description"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-12">
                    <div
                      className="flex items-center justify-center w-12 h-12 rounded-xl mb-3"
                      style={{ background: 'var(--color-surface)' }}
                    >
                      <FaColumns size={20} style={{ color: 'var(--color-text-muted)' }} />
                    </div>
                    <p style={{ color: 'var(--color-text-tertiary)' }}>
                      No columns defined
                    </p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'sql' && (
              <div className="animate-fade-in">
                <div
                  className="rounded-lg overflow-hidden"
                  style={{ border: '1px solid var(--color-border)' }}
                >
                  <SyntaxHighlighter
                    language="sql"
                    style={atomOneDark}
                    customStyle={{
                      margin: 0,
                      padding: '1.25rem',
                      background: 'var(--color-bg-primary)',
                      fontSize: '0.875rem',
                      lineHeight: '1.7',
                    }}
                    showLineNumbers
                    lineNumberStyle={{
                      color: 'var(--color-text-muted)',
                      paddingRight: '1rem',
                      minWidth: '2.5rem',
                    }}
                  >
                    {sql.raw_code || "-- No SQL code available"}
                  </SyntaxHighlighter>
                </div>
              </div>
            )}

            {activeTab === 'lineage' && (
              <div className="animate-fade-in">
                <div className="flex flex-col items-center justify-center py-8">
                  <div
                    className="flex items-center justify-center w-14 h-14 rounded-xl mb-4"
                    style={{
                      background: 'linear-gradient(135deg, #22c55e 0%, #3b82f6 50%, #f59e0b 100%)',
                    }}
                  >
                    <FaProjectDiagram size={24} className="text-white" />
                  </div>
                  <p
                    className="text-sm mb-4"
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    View full lineage for <strong>{general.name || modelName}</strong>
                  </p>
                  <button
                    onClick={() => navigate(`/cross-platform-lineage?asset=dbt.${modelName}`)}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200"
                    style={{
                      background: 'var(--color-accent)',
                      color: 'white',
                    }}
                  >
                    <FaProjectDiagram size={12} />
                    Open in Cross-Platform Lineage
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default ModelDetails;
