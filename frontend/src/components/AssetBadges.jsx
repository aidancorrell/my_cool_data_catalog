// src/components/AssetBadges.jsx
// Badge components for asset layers, types, and materialization

import React from 'react';
import {
  FaDatabase,
  FaCogs,
  FaChartLine,
  FaTable,
  FaEye,
  FaLayerGroup,
  FaCube,
  FaSeedling,
  FaCamera,
  FaVial,
  FaStream,
  FaFile,
  FaPlug,
  FaChartBar,
  FaFileAlt,
  FaChartPie,
  FaBook,
  FaRobot,
} from 'react-icons/fa';

// Layer configurations
export const layerConfig = {
  source: {
    name: 'Source',
    icon: FaDatabase,
    color: '#22c55e',
    bgColor: 'rgba(34, 197, 94, 0.15)',
    description: 'Raw data sources',
  },
  transformation: {
    name: 'Transformation',
    icon: FaCogs,
    color: '#3b82f6',
    bgColor: 'rgba(59, 130, 246, 0.15)',
    description: 'Data transformations',
  },
  exposure: {
    name: 'Exposure',
    icon: FaChartLine,
    color: '#f59e0b',
    bgColor: 'rgba(245, 158, 11, 0.15)',
    description: 'BI & Analytics',
  },
};

// Asset type configurations
export const assetTypeConfig = {
  // Source types
  database: { name: 'Database', icon: FaDatabase, color: '#22c55e' },
  schema: { name: 'Schema', icon: FaLayerGroup, color: '#22c55e' },
  table: { name: 'Table', icon: FaTable, color: '#22c55e' },
  view: { name: 'View', icon: FaEye, color: '#22c55e' },
  materialized_view: { name: 'Materialized View', icon: FaLayerGroup, color: '#22c55e' },
  stream: { name: 'Stream', icon: FaStream, color: '#06b6d4' },
  topic: { name: 'Topic', icon: FaStream, color: '#06b6d4' },
  file: { name: 'File', icon: FaFile, color: '#71717a' },
  api: { name: 'API', icon: FaPlug, color: '#8b5cf6' },

  // Transformation types
  model: { name: 'Model', icon: FaCube, color: '#3b82f6' },
  seed: { name: 'Seed', icon: FaSeedling, color: '#10b981' },
  snapshot: { name: 'Snapshot', icon: FaCamera, color: '#6366f1' },
  macro: { name: 'Macro', icon: FaCogs, color: '#71717a' },
  test: { name: 'Test', icon: FaVial, color: '#ef4444' },

  // Exposure types
  dashboard: { name: 'Dashboard', icon: FaChartBar, color: '#f59e0b' },
  report: { name: 'Report', icon: FaFileAlt, color: '#f59e0b' },
  chart: { name: 'Chart', icon: FaChartPie, color: '#f59e0b' },
  notebook: { name: 'Notebook', icon: FaBook, color: '#8b5cf6' },
  application: { name: 'Application', icon: FaPlug, color: '#ec4899' },
  ml_model: { name: 'ML Model', icon: FaRobot, color: '#14b8a6' },
};

// Materialization configurations
export const materializationConfig = {
  table: { name: 'Table', color: '#f59e0b', bgColor: 'rgba(245, 158, 11, 0.15)' },
  view: { name: 'View', color: '#22c55e', bgColor: 'rgba(34, 197, 94, 0.15)' },
  incremental: { name: 'Incremental', color: '#ef4444', bgColor: 'rgba(239, 68, 68, 0.15)' },
  ephemeral: { name: 'Ephemeral', color: '#3b82f6', bgColor: 'rgba(59, 130, 246, 0.15)' },
  materialized_view: { name: 'Materialized', color: '#8b5cf6', bgColor: 'rgba(139, 92, 246, 0.15)' },
  external: { name: 'External', color: '#71717a', bgColor: 'rgba(113, 113, 122, 0.15)' },
};

// Get config with fallback
export const getLayerConfig = (layer) => {
  const key = layer?.toLowerCase?.() || 'transformation';
  return layerConfig[key] || layerConfig.transformation;
};

export const getAssetTypeConfig = (type) => {
  const key = type?.toLowerCase?.().replace(' ', '_') || 'model';
  return assetTypeConfig[key] || { name: type || 'Unknown', icon: FaCube, color: '#71717a' };
};

export const getMaterializationConfig = (mat) => {
  const key = mat?.toLowerCase?.().replace(' ', '_') || 'view';
  return materializationConfig[key] || { name: mat || 'Unknown', color: '#71717a', bgColor: 'rgba(113, 113, 122, 0.15)' };
};

// Layer Badge Component
export const LayerBadge = ({ layer, size = 'sm', showIcon = true }) => {
  const config = getLayerConfig(layer);
  const Icon = config.icon;

  const sizes = {
    xs: { icon: 10, padding: 'px-1.5 py-0.5', text: 'text-xs' },
    sm: { icon: 12, padding: 'px-2 py-1', text: 'text-xs' },
    md: { icon: 14, padding: 'px-2.5 py-1.5', text: 'text-sm' },
  };

  const s = sizes[size] || sizes.sm;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ${s.padding} ${s.text}`}
      style={{
        background: config.bgColor,
        color: config.color,
      }}
    >
      {showIcon && <Icon size={s.icon} />}
      {config.name}
    </span>
  );
};

// Asset Type Badge Component
export const AssetTypeBadge = ({ type, size = 'sm' }) => {
  const config = getAssetTypeConfig(type);
  const Icon = config.icon;

  const sizes = {
    xs: { icon: 10, padding: 'px-1.5 py-0.5', text: 'text-xs' },
    sm: { icon: 12, padding: 'px-2 py-1', text: 'text-xs' },
    md: { icon: 14, padding: 'px-2.5 py-1.5', text: 'text-sm' },
  };

  const s = sizes[size] || sizes.sm;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded font-medium ${s.padding} ${s.text}`}
      style={{
        background: 'var(--color-surface)',
        color: config.color,
        border: '1px solid var(--color-border)',
      }}
    >
      <Icon size={s.icon} />
      {config.name}
    </span>
  );
};

// Materialization Badge Component
export const MaterializationBadge = ({ materialization, size = 'sm' }) => {
  const config = getMaterializationConfig(materialization);

  const sizes = {
    xs: { padding: 'px-1.5 py-0.5', text: 'text-xs' },
    sm: { padding: 'px-2 py-0.5', text: 'text-xs' },
    md: { padding: 'px-2.5 py-1', text: 'text-sm' },
  };

  const s = sizes[size] || sizes.sm;

  return (
    <span
      className={`inline-flex items-center rounded-full font-medium ${s.padding} ${s.text}`}
      style={{
        background: config.bgColor,
        color: config.color,
      }}
    >
      {config.name}
    </span>
  );
};

// Layer Icon (standalone)
export const LayerIcon = ({ layer, size = 16 }) => {
  const config = getLayerConfig(layer);
  const Icon = config.icon;

  return (
    <div
      className="flex items-center justify-center rounded-lg"
      style={{
        width: size + 12,
        height: size + 12,
        background: config.bgColor,
        color: config.color,
      }}
    >
      <Icon size={size} />
    </div>
  );
};

export default LayerBadge;
