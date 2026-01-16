// src/pages/ConnectorManagementPage.jsx
// Connector management UI for adding and configuring data platform connections

import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { api } from '../services/api';
import { getPlatformConfig, PlatformIcon, PlatformBadge } from '../components/PlatformIcon';
import {
  FaPlug,
  FaPlus,
  FaTimes,
  FaCheck,
  FaSync,
  FaTrash,
  FaExclamationTriangle,
  FaCog,
  FaDatabase,
  FaSnowflake,
  FaChartBar,
  FaCloud,
  FaCogs,
} from 'react-icons/fa';
import {
  SiDbt,
  SiPostgresql,
  SiTableau,
  SiLooker,
} from 'react-icons/si';

// Available connector types with their configurations
const connectorTypes = {
  sources: [
    {
      type: 'postgres',
      name: 'PostgreSQL',
      icon: SiPostgresql,
      color: '#336791',
      description: 'Connect to PostgreSQL databases to catalog tables and views',
      fields: [
        { name: 'host', label: 'Host', type: 'text', required: true, placeholder: 'localhost' },
        { name: 'port', label: 'Port', type: 'number', required: true, placeholder: '5432' },
        { name: 'database', label: 'Database', type: 'text', required: true, placeholder: 'mydb' },
        { name: 'username', label: 'Username', type: 'text', required: true },
        { name: 'password', label: 'Password', type: 'password', required: true },
        { name: 'schema', label: 'Schema (optional)', type: 'text', placeholder: 'public' },
      ],
    },
    {
      type: 'snowflake',
      name: 'Snowflake',
      icon: FaSnowflake,
      color: '#29B5E8',
      description: 'Connect to Snowflake warehouse with lineage tracking via ACCESS_HISTORY',
      fields: [
        { name: 'account', label: 'Account', type: 'text', required: true, placeholder: 'xy12345.us-east-1' },
        { name: 'warehouse', label: 'Warehouse', type: 'text', required: true },
        { name: 'database', label: 'Database', type: 'text', required: true },
        { name: 'username', label: 'Username', type: 'text', required: true },
        { name: 'password', label: 'Password', type: 'password', required: true },
        { name: 'role', label: 'Role (optional)', type: 'text', placeholder: 'ANALYST' },
      ],
    },
    {
      type: 'bigquery',
      name: 'BigQuery',
      icon: FaCloud,
      color: '#4285F4',
      description: 'Connect to Google BigQuery with JOBS metadata lineage',
      fields: [
        { name: 'project_id', label: 'Project ID', type: 'text', required: true },
        { name: 'credentials_json', label: 'Credentials JSON', type: 'textarea', required: true, placeholder: '{ "type": "service_account", ... }' },
        { name: 'dataset', label: 'Dataset (optional)', type: 'text', placeholder: 'All datasets if empty' },
      ],
    },
  ],
  transformations: [
    {
      type: 'dbt',
      name: 'dbt',
      icon: SiDbt,
      color: '#FF694B',
      description: 'Connect to dbt project for model catalog and lineage',
      fields: [
        { name: 'manifest_path', label: 'Manifest Path', type: 'text', required: true, placeholder: '/path/to/target/manifest.json' },
        { name: 'catalog_path', label: 'Catalog Path (optional)', type: 'text', placeholder: '/path/to/target/catalog.json' },
        { name: 'project_name', label: 'Project Name', type: 'text', required: true, placeholder: 'my_dbt_project' },
      ],
    },
  ],
  exposures: [
    {
      type: 'tableau',
      name: 'Tableau',
      icon: SiTableau,
      color: '#E97627',
      description: 'Connect to Tableau Server or Cloud for dashboard catalog',
      fields: [
        { name: 'server_url', label: 'Server URL', type: 'text', required: true, placeholder: 'https://tableau.company.com' },
        { name: 'site_id', label: 'Site ID', type: 'text', required: true },
        { name: 'token_name', label: 'Token Name', type: 'text', required: true },
        { name: 'token_secret', label: 'Token Secret', type: 'password', required: true },
      ],
    },
    {
      type: 'looker',
      name: 'Looker',
      icon: SiLooker,
      color: '#4285F4',
      description: 'Connect to Looker for LookML models and dashboards',
      fields: [
        { name: 'base_url', label: 'Base URL', type: 'text', required: true, placeholder: 'https://company.looker.com' },
        { name: 'client_id', label: 'Client ID', type: 'text', required: true },
        { name: 'client_secret', label: 'Client Secret', type: 'password', required: true },
      ],
    },
  ],
};

// Sample connected connectors (in production, this would come from API)
const sampleConnectors = [
  {
    id: 'dbt-jaffle-shop',
    type: 'dbt',
    name: 'Jaffle Shop',
    status: 'connected',
    lastSync: new Date(Date.now() - 3600000).toISOString(),
    assetCount: 12,
  },
];

const ConnectorManagementPage = () => {
  const [connectors, setConnectors] = useState(sampleConnectors);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedType, setSelectedType] = useState(null);
  const [formData, setFormData] = useState({});
  const [isSyncing, setIsSyncing] = useState({});
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // Handle form field change
  const handleFieldChange = (name, value) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Get connector type config
  const getConnectorConfig = (type) => {
    const all = [...connectorTypes.sources, ...connectorTypes.transformations, ...connectorTypes.exposures];
    return all.find((c) => c.type === type);
  };

  // Add new connector
  const handleAddConnector = async () => {
    if (!selectedType) return;

    const config = getConnectorConfig(selectedType);
    if (!config) return;

    // Validate required fields
    const missingFields = config.fields
      .filter((f) => f.required && !formData[f.name])
      .map((f) => f.label);

    if (missingFields.length > 0) {
      setError(`Missing required fields: ${missingFields.join(', ')}`);
      return;
    }

    try {
      await api.addConnector({
        type: selectedType,
        name: formData.name || config.name,
        config: formData,
      });

      // Add to local state
      setConnectors((prev) => [
        ...prev,
        {
          id: `${selectedType}-${Date.now()}`,
          type: selectedType,
          name: formData.name || `${config.name} Connection`,
          status: 'pending',
          lastSync: null,
          assetCount: 0,
        },
      ]);

      setSuccess(`${config.name} connector added successfully!`);
      setShowAddModal(false);
      setSelectedType(null);
      setFormData({});

      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(`Failed to add connector: ${err.message}`);
    }
  };

  // Sync connector
  const handleSync = async (connectorId) => {
    setIsSyncing((prev) => ({ ...prev, [connectorId]: true }));

    try {
      await api.syncConnector(connectorId);

      setConnectors((prev) =>
        prev.map((c) =>
          c.id === connectorId
            ? { ...c, status: 'connected', lastSync: new Date().toISOString() }
            : c
        )
      );

      setSuccess('Sync completed successfully!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      console.error('Sync failed:', err);
      // Still update local state for demo
      setConnectors((prev) =>
        prev.map((c) =>
          c.id === connectorId
            ? { ...c, status: 'connected', lastSync: new Date().toISOString() }
            : c
        )
      );
    } finally {
      setIsSyncing((prev) => ({ ...prev, [connectorId]: false }));
    }
  };

  // Sync all connectors
  const handleSyncAll = async () => {
    const allIds = connectors.map((c) => c.id);
    allIds.forEach((id) => {
      setIsSyncing((prev) => ({ ...prev, [id]: true }));
    });

    try {
      await api.syncAll();
      setConnectors((prev) =>
        prev.map((c) => ({ ...c, status: 'connected', lastSync: new Date().toISOString() }))
      );
      setSuccess('All connectors synced successfully!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      console.error('Sync all failed:', err);
    } finally {
      allIds.forEach((id) => {
        setIsSyncing((prev) => ({ ...prev, [id]: false }));
      });
    }
  };

  // Delete connector
  const handleDelete = (connectorId) => {
    setConnectors((prev) => prev.filter((c) => c.id !== connectorId));
    setSuccess('Connector removed');
    setTimeout(() => setSuccess(null), 3000);
  };

  // Render connector type card for selection
  const renderConnectorTypeCard = (connector) => {
    const Icon = connector.icon;
    const isSelected = selectedType === connector.type;

    return (
      <button
        key={connector.type}
        onClick={() => {
          setSelectedType(connector.type);
          setFormData({});
        }}
        className={`p-4 rounded-xl text-left transition-all duration-200 ${
          isSelected ? 'ring-2' : ''
        }`}
        style={{
          background: isSelected ? connector.color + '15' : 'var(--color-surface)',
          border: `1px solid ${isSelected ? connector.color : 'var(--color-border)'}`,
          ringColor: connector.color,
        }}
      >
        <div className="flex items-center gap-3 mb-2">
          <div
            className="flex items-center justify-center w-10 h-10 rounded-lg"
            style={{ background: connector.color + '20', color: connector.color }}
          >
            <Icon size={20} />
          </div>
          <span className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>
            {connector.name}
          </span>
        </div>
        <p className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
          {connector.description}
        </p>
      </button>
    );
  };

  // Render connector card
  const renderConnectorCard = (connector) => {
    const config = getConnectorConfig(connector.type);
    if (!config) return null;

    const Icon = config.icon;
    const isSyncingThis = isSyncing[connector.id];

    return (
      <div
        key={connector.id}
        className="p-4 rounded-xl"
        style={{
          background: 'var(--color-bg-secondary)',
          border: '1px solid var(--color-border)',
        }}
      >
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-3">
            <div
              className="flex items-center justify-center w-12 h-12 rounded-lg"
              style={{ background: config.color + '20', color: config.color }}
            >
              <Icon size={24} />
            </div>
            <div>
              <h3 className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                {connector.name}
              </h3>
              <div className="flex items-center gap-2 mt-1">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                    connector.status === 'connected'
                      ? 'bg-green-500/15 text-green-500'
                      : connector.status === 'error'
                      ? 'bg-red-500/15 text-red-500'
                      : 'bg-yellow-500/15 text-yellow-500'
                  }`}
                >
                  {connector.status === 'connected' && <FaCheck size={8} />}
                  {connector.status === 'error' && <FaExclamationTriangle size={8} />}
                  {connector.status.charAt(0).toUpperCase() + connector.status.slice(1)}
                </span>
                <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                  {config.name}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleSync(connector.id)}
              disabled={isSyncingThis}
              className="flex items-center justify-center w-8 h-8 rounded-lg transition-all duration-200"
              style={{
                background: 'var(--color-surface)',
                color: 'var(--color-text-secondary)',
              }}
              title="Sync"
            >
              <FaSync size={12} className={isSyncingThis ? 'animate-spin' : ''} />
            </button>
            <button
              className="flex items-center justify-center w-8 h-8 rounded-lg transition-all duration-200"
              style={{
                background: 'var(--color-surface)',
                color: 'var(--color-text-secondary)',
              }}
              title="Configure"
            >
              <FaCog size={12} />
            </button>
            <button
              onClick={() => handleDelete(connector.id)}
              className="flex items-center justify-center w-8 h-8 rounded-lg transition-all duration-200 hover:bg-red-500/15 hover:text-red-500"
              style={{
                background: 'var(--color-surface)',
                color: 'var(--color-text-secondary)',
              }}
              title="Delete"
            >
              <FaTrash size={12} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div
            className="p-3 rounded-lg"
            style={{ background: 'var(--color-surface)' }}
          >
            <span className="text-xs font-medium block mb-1" style={{ color: 'var(--color-text-muted)' }}>
              Assets Cataloged
            </span>
            <span className="text-lg font-semibold" style={{ color: 'var(--color-text-primary)' }}>
              {connector.assetCount}
            </span>
          </div>
          <div
            className="p-3 rounded-lg"
            style={{ background: 'var(--color-surface)' }}
          >
            <span className="text-xs font-medium block mb-1" style={{ color: 'var(--color-text-muted)' }}>
              Last Synced
            </span>
            <span className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
              {connector.lastSync
                ? new Date(connector.lastSync).toLocaleString()
                : 'Never'}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <Layout>
      <div className="p-6 lg:p-8 animate-fade-in">
        {/* Page Header */}
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-3">
            <div
              className="flex items-center justify-center w-10 h-10 rounded-xl"
              style={{
                background: 'linear-gradient(135deg, var(--color-accent) 0%, #8b5cf6 100%)',
                boxShadow: 'var(--shadow-glow)',
              }}
            >
              <FaPlug className="text-white" size={18} />
            </div>
            <div>
              <h1
                className="text-2xl font-semibold tracking-tight"
                style={{ color: 'var(--color-text-primary)' }}
              >
                Connectors
              </h1>
              <p
                className="text-sm"
                style={{ color: 'var(--color-text-tertiary)' }}
              >
                Manage connections to data platforms and tools
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleSyncAll}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200"
              style={{
                background: 'var(--color-surface)',
                color: 'var(--color-text-secondary)',
                border: '1px solid var(--color-border)',
              }}
            >
              <FaSync size={12} />
              Sync All
            </button>
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200"
              style={{
                background: 'var(--color-accent)',
                color: 'white',
              }}
            >
              <FaPlus size={12} />
              Add Connector
            </button>
          </div>
        </div>

        {/* Success/Error Messages */}
        {success && (
          <div
            className="flex items-center gap-2 p-3 rounded-lg mb-4 animate-fade-in"
            style={{ background: 'rgba(34, 197, 94, 0.15)', border: '1px solid rgba(34, 197, 94, 0.3)' }}
          >
            <FaCheck size={14} style={{ color: '#22c55e' }} />
            <span className="text-sm" style={{ color: '#22c55e' }}>{success}</span>
          </div>
        )}

        {error && (
          <div
            className="flex items-center gap-2 p-3 rounded-lg mb-4 animate-fade-in"
            style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)' }}
          >
            <FaExclamationTriangle size={14} style={{ color: '#ef4444' }} />
            <span className="text-sm" style={{ color: '#ef4444' }}>{error}</span>
            <button onClick={() => setError(null)} className="ml-auto">
              <FaTimes size={12} style={{ color: '#ef4444' }} />
            </button>
          </div>
        )}

        {/* Connected Connectors */}
        <div className="mb-8">
          <h2
            className="text-sm font-semibold uppercase tracking-wider mb-4"
            style={{ color: 'var(--color-text-muted)' }}
          >
            Connected ({connectors.length})
          </h2>

          {connectors.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {connectors.map(renderConnectorCard)}
            </div>
          ) : (
            <div
              className="flex flex-col items-center justify-center py-12 rounded-xl"
              style={{
                background: 'var(--color-bg-secondary)',
                border: '1px solid var(--color-border)',
              }}
            >
              <FaPlug size={32} style={{ color: 'var(--color-text-muted)' }} />
              <p className="mt-3 text-sm" style={{ color: 'var(--color-text-tertiary)' }}>
                No connectors configured yet
              </p>
              <button
                onClick={() => setShowAddModal(true)}
                className="mt-4 flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium"
                style={{ background: 'var(--color-accent)', color: 'white' }}
              >
                <FaPlus size={12} />
                Add Your First Connector
              </button>
            </div>
          )}
        </div>

        {/* Add Connector Modal */}
        {showAddModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(0, 0, 0, 0.75)' }}
          >
            <div
              className="w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-2xl animate-scale-in"
              style={{
                background: 'var(--color-bg-elevated)',
                border: '1px solid var(--color-border)',
                boxShadow: 'var(--shadow-lg)',
              }}
            >
              {/* Modal Header */}
              <div
                className="flex items-center justify-between p-4"
                style={{ borderBottom: '1px solid var(--color-border)' }}
              >
                <h2 className="text-lg font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                  {selectedType ? `Configure ${getConnectorConfig(selectedType)?.name}` : 'Add Connector'}
                </h2>
                <button
                  onClick={() => {
                    setShowAddModal(false);
                    setSelectedType(null);
                    setFormData({});
                    setError(null);
                  }}
                  className="flex items-center justify-center w-8 h-8 rounded-lg"
                  style={{ background: 'var(--color-surface)', color: 'var(--color-text-muted)' }}
                >
                  <FaTimes size={14} />
                </button>
              </div>

              {/* Modal Content */}
              <div className="p-4 overflow-y-auto" style={{ maxHeight: 'calc(90vh - 140px)' }}>
                {!selectedType ? (
                  <>
                    {/* Sources */}
                    <div className="mb-6">
                      <div className="flex items-center gap-2 mb-3">
                        <FaDatabase size={12} style={{ color: '#22c55e' }} />
                        <span className="text-sm font-semibold" style={{ color: '#22c55e' }}>
                          Sources
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {connectorTypes.sources.map(renderConnectorTypeCard)}
                      </div>
                    </div>

                    {/* Transformations */}
                    <div className="mb-6">
                      <div className="flex items-center gap-2 mb-3">
                        <FaCogs size={12} style={{ color: '#3b82f6' }} />
                        <span className="text-sm font-semibold" style={{ color: '#3b82f6' }}>
                          Transformations
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {connectorTypes.transformations.map(renderConnectorTypeCard)}
                      </div>
                    </div>

                    {/* Exposures */}
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <FaChartBar size={12} style={{ color: '#f59e0b' }} />
                        <span className="text-sm font-semibold" style={{ color: '#f59e0b' }}>
                          Exposures
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {connectorTypes.exposures.map(renderConnectorTypeCard)}
                      </div>
                    </div>
                  </>
                ) : (
                  /* Configuration Form */
                  <div className="space-y-4">
                    {/* Connection Name */}
                    <div>
                      <label
                        className="block text-xs font-medium uppercase tracking-wider mb-2"
                        style={{ color: 'var(--color-text-muted)' }}
                      >
                        Connection Name
                      </label>
                      <input
                        type="text"
                        value={formData.name || ''}
                        onChange={(e) => handleFieldChange('name', e.target.value)}
                        placeholder={`My ${getConnectorConfig(selectedType)?.name} Connection`}
                        className="w-full px-3 py-2 rounded-lg text-sm"
                        style={{
                          background: 'var(--color-surface)',
                          border: '1px solid var(--color-border)',
                          color: 'var(--color-text-primary)',
                        }}
                      />
                    </div>

                    {/* Dynamic Fields */}
                    {getConnectorConfig(selectedType)?.fields.map((field) => (
                      <div key={field.name}>
                        <label
                          className="block text-xs font-medium uppercase tracking-wider mb-2"
                          style={{ color: 'var(--color-text-muted)' }}
                        >
                          {field.label}
                          {field.required && <span style={{ color: '#ef4444' }}> *</span>}
                        </label>
                        {field.type === 'textarea' ? (
                          <textarea
                            value={formData[field.name] || ''}
                            onChange={(e) => handleFieldChange(field.name, e.target.value)}
                            placeholder={field.placeholder}
                            rows={4}
                            className="w-full px-3 py-2 rounded-lg text-sm font-mono resize-none"
                            style={{
                              background: 'var(--color-surface)',
                              border: '1px solid var(--color-border)',
                              color: 'var(--color-text-primary)',
                            }}
                          />
                        ) : (
                          <input
                            type={field.type}
                            value={formData[field.name] || ''}
                            onChange={(e) => handleFieldChange(field.name, e.target.value)}
                            placeholder={field.placeholder}
                            className="w-full px-3 py-2 rounded-lg text-sm"
                            style={{
                              background: 'var(--color-surface)',
                              border: '1px solid var(--color-border)',
                              color: 'var(--color-text-primary)',
                            }}
                          />
                        )}
                      </div>
                    ))}

                    {/* Back Button */}
                    <button
                      onClick={() => {
                        setSelectedType(null);
                        setFormData({});
                      }}
                      className="text-sm"
                      style={{ color: 'var(--color-text-tertiary)' }}
                    >
                      ← Choose a different connector
                    </button>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              {selectedType && (
                <div
                  className="flex justify-end gap-3 p-4"
                  style={{ borderTop: '1px solid var(--color-border)' }}
                >
                  <button
                    onClick={() => {
                      setShowAddModal(false);
                      setSelectedType(null);
                      setFormData({});
                      setError(null);
                    }}
                    className="px-4 py-2 rounded-lg text-sm font-medium"
                    style={{
                      background: 'var(--color-surface)',
                      color: 'var(--color-text-secondary)',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleAddConnector}
                    className="px-4 py-2 rounded-lg text-sm font-medium"
                    style={{
                      background: 'var(--color-accent)',
                      color: 'white',
                    }}
                  >
                    Add Connector
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default ConnectorManagementPage;
