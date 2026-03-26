// src/pages/AssetBrowserPage.jsx
// Unified Asset Browser with multi-platform support

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { PlatformBadge, getPlatformConfig } from '../components/PlatformIcon';
import { LayerBadge, AssetTypeBadge, MaterializationBadge, getLayerConfig } from '../components/AssetBadges';
import { api, legacyApi } from '../services/api';
import {
  FaSearch,
  FaFilter,
  FaDatabase,
  FaCogs,
  FaChartLine,
  FaTable,
  FaChevronRight,
  FaTimes,
  FaColumns,
  FaSortAmountDown,
  FaSortAmountUp,
  FaThLarge,
  FaList,
} from 'react-icons/fa';

const AssetBrowserPage = () => {
  const [assets, setAssets] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'list'
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');

  // Filters
  const [filters, setFilters] = useState({
    layers: [],
    platforms: [],
    assetTypes: [],
  });
  const [showFilters, setShowFilters] = useState(true);

  const navigate = useNavigate();

  // Fetch assets on mount
  useEffect(() => {
    const fetchAssets = async () => {
      setIsLoading(true);
      try {
        // Try v2 API first, fall back to legacy
        try {
          const data = await api.getAssets();
          if (Array.isArray(data) && data.length > 0) {
            setAssets(data);
          } else {
            throw new Error('Empty response');
          }
        } catch {
          // Fall back to legacy manifest
          const manifest = await legacyApi.getManifest();
          if (manifest.nodes) {
            const legacyAssets = Object.values(manifest.nodes).map(node => ({
              id: node.unique_id,
              name: node.name,
              layer: node.resource_type === 'source' ? 'source' : 'transformation',
              asset_type: node.resource_type || 'model',
              platform: 'dbt',
              description: node.description,
              database: node.database,
              schema: node.schema,
              materialization: node.config?.materialized,
              tags: node.tags || [],
              columns: node.columns ? Object.values(node.columns) : [],
            }));
            setAssets(legacyAssets);
          }
        }
      } catch (err) {
        console.error('Failed to fetch assets:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAssets();
  }, []);

  // Get unique filter options
  const filterOptions = useMemo(() => {
    const layers = [...new Set(assets.map(a => a.layer).filter(Boolean))];
    const platforms = [...new Set(assets.map(a => a.platform).filter(Boolean))];
    const assetTypes = [...new Set(assets.map(a => a.asset_type).filter(Boolean))];
    return { layers, platforms, assetTypes };
  }, [assets]);

  // Filter and sort assets
  const filteredAssets = useMemo(() => {
    let result = assets;

    // Apply search
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(asset =>
        asset.name?.toLowerCase().includes(term) ||
        asset.description?.toLowerCase().includes(term) ||
        asset.schema?.toLowerCase().includes(term) ||
        asset.tags?.some(t => t.toLowerCase().includes(term)) ||
        asset.columns?.some(c => c.name?.toLowerCase().includes(term))
      );
    }

    // Apply filters
    if (filters.layers.length > 0) {
      result = result.filter(a => filters.layers.includes(a.layer));
    }
    if (filters.platforms.length > 0) {
      result = result.filter(a => filters.platforms.includes(a.platform));
    }
    if (filters.assetTypes.length > 0) {
      result = result.filter(a => filters.assetTypes.includes(a.asset_type));
    }

    // Sort
    result = [...result].sort((a, b) => {
      let aVal = a[sortBy] || '';
      let bVal = b[sortBy] || '';
      if (typeof aVal === 'string') aVal = aVal.toLowerCase();
      if (typeof bVal === 'string') bVal = bVal.toLowerCase();

      if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [assets, searchTerm, filters, sortBy, sortOrder]);

  // Toggle filter
  const toggleFilter = (category, value) => {
    setFilters(prev => ({
      ...prev,
      [category]: prev[category].includes(value)
        ? prev[category].filter(v => v !== value)
        : [...prev[category], value],
    }));
  };

  // Clear all filters
  const clearFilters = () => {
    setFilters({ layers: [], platforms: [], assetTypes: [] });
    setSearchTerm('');
  };

  const hasActiveFilters = filters.layers.length > 0 || filters.platforms.length > 0 || filters.assetTypes.length > 0 || searchTerm;

  // Handle asset click
  const handleAssetClick = (asset) => {
    // Navigate to model details for dbt models, or asset details for others
    if (asset.platform === 'dbt' && (asset.asset_type === 'model' || asset.asset_type === 'Model')) {
      navigate(`/model-details/${asset.name}`);
    } else {
      navigate(`/asset/${encodeURIComponent(asset.id)}`);
    }
  };

  return (
    <Layout>
      <div className="flex h-full">
        {/* Filter Sidebar */}
        {showFilters && (
          <aside
            className="w-64 flex-shrink-0 p-5 overflow-y-auto animate-slide-in"
            style={{
              background: 'var(--color-bg-secondary)',
              borderRight: '1px solid var(--color-border)',
            }}
          >
            {/* Filter Header */}
            <div className="flex items-center justify-between mb-6">
              <h2
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Filters
              </h2>
              {hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  className="text-xs px-2 py-1 rounded transition-colors"
                  style={{ color: 'var(--color-accent)' }}
                >
                  Clear all
                </button>
              )}
            </div>

            {/* Layer Filter */}
            <div className="mb-6">
              <h3
                className="text-xs font-medium uppercase tracking-wider mb-3 flex items-center gap-2"
                style={{ color: 'var(--color-text-muted)' }}
              >
                <FaDatabase size={12} />
                Layer
              </h3>
              <div className="space-y-1">
                {['source', 'transformation', 'exposure'].map(layer => {
                  const config = getLayerConfig(layer);
                  const isActive = filters.layers.includes(layer);
                  const count = assets.filter(a => a.layer === layer).length;

                  return (
                    <button
                      key={layer}
                      onClick={() => toggleFilter('layers', layer)}
                      className="flex items-center justify-between w-full px-3 py-2 rounded-lg transition-all duration-200"
                      style={{
                        background: isActive ? config.bgColor : 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <config.icon size={14} style={{ color: config.color }} />
                        <span
                          className="text-sm"
                          style={{ color: isActive ? config.color : 'var(--color-text-secondary)' }}
                        >
                          {config.name}
                        </span>
                      </div>
                      <span
                        className="text-xs px-1.5 py-0.5 rounded"
                        style={{
                          background: 'var(--color-surface)',
                          color: 'var(--color-text-muted)',
                        }}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Platform Filter */}
            <div className="mb-6">
              <h3
                className="text-xs font-medium uppercase tracking-wider mb-3 flex items-center gap-2"
                style={{ color: 'var(--color-text-muted)' }}
              >
                <FaCogs size={12} />
                Platform
              </h3>
              <div className="space-y-1">
                {filterOptions.platforms.map(platform => {
                  const config = getPlatformConfig(platform);
                  const isActive = filters.platforms.includes(platform);
                  const count = assets.filter(a => a.platform === platform).length;

                  return (
                    <button
                      key={platform}
                      onClick={() => toggleFilter('platforms', platform)}
                      className="flex items-center justify-between w-full px-3 py-2 rounded-lg transition-all duration-200"
                      style={{
                        background: isActive ? config.bgColor : 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <config.icon size={14} style={{ color: config.color }} />
                        <span
                          className="text-sm"
                          style={{ color: isActive ? config.color : 'var(--color-text-secondary)' }}
                        >
                          {config.name}
                        </span>
                      </div>
                      <span
                        className="text-xs px-1.5 py-0.5 rounded"
                        style={{
                          background: 'var(--color-surface)',
                          color: 'var(--color-text-muted)',
                        }}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stats Card */}
            <div
              className="p-4 rounded-xl"
              style={{
                background: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
              }}
            >
              <div className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--color-text-muted)' }}>
                Summary
              </div>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm" style={{ color: 'var(--color-text-tertiary)' }}>Total Assets</span>
                  <span className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>{assets.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm" style={{ color: 'var(--color-text-tertiary)' }}>Filtered</span>
                  <span className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>{filteredAssets.length}</span>
                </div>
              </div>
            </div>
          </aside>
        )}

        {/* Main Content */}
        <main className="flex-1 p-6 lg:p-8 overflow-y-auto">
          {/* Header */}
          <div className="mb-6 animate-fade-in">
            <div className="flex items-center gap-3 mb-2">
              <div
                className="flex items-center justify-center w-10 h-10 rounded-xl"
                style={{
                  background: 'linear-gradient(135deg, var(--color-accent) 0%, #6366f1 100%)',
                  boxShadow: 'var(--shadow-glow)',
                }}
              >
                <FaThLarge className="text-white" size={18} />
              </div>
              <div>
                <h1
                  className="text-2xl font-semibold tracking-tight"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  Asset Browser
                </h1>
                <p
                  className="text-sm"
                  style={{ color: 'var(--color-text-tertiary)' }}
                >
                  Explore all data assets across platforms
                </p>
              </div>
            </div>
          </div>

          {/* Search and Controls Bar */}
          <div
            className="flex items-center gap-4 mb-6 p-4 rounded-xl animate-slide-up"
            style={{
              background: 'var(--color-bg-secondary)',
              border: '1px solid var(--color-border)',
            }}
          >
            {/* Search */}
            <div className="relative flex-1">
              <FaSearch
                className="absolute left-3 top-1/2 transform -translate-y-1/2"
                size={14}
                style={{ color: 'var(--color-text-muted)' }}
              />
              <input
                type="text"
                placeholder="Search assets by name, description, column..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-lg transition-all duration-200"
                style={{
                  background: 'var(--color-bg-tertiary)',
                  border: '1px solid var(--color-border)',
                  color: 'var(--color-text-primary)',
                  fontSize: '0.875rem',
                }}
              />
            </div>

            {/* Filter Toggle */}
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg transition-all duration-200"
              style={{
                background: showFilters ? 'var(--color-accent-muted)' : 'var(--color-surface)',
                color: showFilters ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              <FaFilter size={14} />
              <span className="text-sm font-medium">Filters</span>
            </button>

            {/* View Mode Toggle */}
            <div
              className="flex rounded-lg overflow-hidden"
              style={{ border: '1px solid var(--color-border)' }}
            >
              <button
                onClick={() => setViewMode('grid')}
                className="px-3 py-2 transition-all duration-200"
                style={{
                  background: viewMode === 'grid' ? 'var(--color-accent)' : 'var(--color-surface)',
                  color: viewMode === 'grid' ? 'white' : 'var(--color-text-tertiary)',
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                <FaThLarge size={14} />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className="px-3 py-2 transition-all duration-200"
                style={{
                  background: viewMode === 'list' ? 'var(--color-accent)' : 'var(--color-surface)',
                  color: viewMode === 'list' ? 'white' : 'var(--color-text-tertiary)',
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                <FaList size={14} />
              </button>
            </div>

            {/* Sort */}
            <button
              onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg transition-all duration-200"
              style={{
                background: 'var(--color-surface)',
                color: 'var(--color-text-secondary)',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              {sortOrder === 'asc' ? <FaSortAmountUp size={14} /> : <FaSortAmountDown size={14} />}
            </button>
          </div>

          {/* Active Filter Pills */}
          {hasActiveFilters && (
            <div className="flex flex-wrap gap-2 mb-4 animate-fade-in">
              {filters.layers.map(layer => (
                <span
                  key={layer}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium"
                  style={{
                    background: getLayerConfig(layer).bgColor,
                    color: getLayerConfig(layer).color,
                  }}
                >
                  {getLayerConfig(layer).name}
                  <button
                    onClick={() => toggleFilter('layers', layer)}
                    className="hover:opacity-70"
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                  >
                    <FaTimes size={10} />
                  </button>
                </span>
              ))}
              {filters.platforms.map(platform => (
                <span
                  key={platform}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium"
                  style={{
                    background: getPlatformConfig(platform).bgColor,
                    color: getPlatformConfig(platform).color,
                  }}
                >
                  {getPlatformConfig(platform).name}
                  <button
                    onClick={() => toggleFilter('platforms', platform)}
                    className="hover:opacity-70"
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                  >
                    <FaTimes size={10} />
                  </button>
                </span>
              ))}
              {searchTerm && (
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium"
                  style={{
                    background: 'var(--color-surface)',
                    color: 'var(--color-text-secondary)',
                    border: '1px solid var(--color-border)',
                  }}
                >
                  Search: "{searchTerm}"
                  <button
                    onClick={() => setSearchTerm('')}
                    className="hover:opacity-70"
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                  >
                    <FaTimes size={10} />
                  </button>
                </span>
              )}
            </div>
          )}

          {/* Results */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...Array(6)].map((_, i) => (
                <div
                  key={i}
                  className="p-5 rounded-xl animate-pulse"
                  style={{
                    background: 'var(--color-bg-secondary)',
                    border: '1px solid var(--color-border)',
                  }}
                >
                  <div className="h-5 w-32 rounded mb-3 skeleton" />
                  <div className="h-4 w-48 rounded mb-2 skeleton" />
                  <div className="h-4 w-24 rounded skeleton" />
                </div>
              ))}
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredAssets.map((asset, index) => (
                <AssetCard
                  key={asset.id}
                  asset={asset}
                  onClick={() => handleAssetClick(asset)}
                  style={{ animationDelay: `${index * 30}ms` }}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredAssets.map((asset, index) => (
                <AssetRow
                  key={asset.id}
                  asset={asset}
                  onClick={() => handleAssetClick(asset)}
                  style={{ animationDelay: `${index * 20}ms` }}
                />
              ))}
            </div>
          )}

          {/* Empty State */}
          {!isLoading && filteredAssets.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 animate-fade-in">
              <div
                className="flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
                style={{
                  background: 'var(--color-surface)',
                  color: 'var(--color-text-muted)',
                }}
              >
                <FaSearch size={28} />
              </div>
              <p className="text-lg font-medium mb-1" style={{ color: 'var(--color-text-secondary)' }}>
                No assets found
              </p>
              <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
                Try adjusting your filters or search term
              </p>
            </div>
          )}
        </main>
      </div>
    </Layout>
  );
};

// Asset Card Component
const AssetCard = ({ asset, onClick, style }) => {
  const layerConfig = getLayerConfig(asset.layer);
  const platformConfig = getPlatformConfig(asset.platform);

  return (
    <div
      onClick={onClick}
      className="group p-5 rounded-xl cursor-pointer transition-all duration-200 animate-slide-up"
      style={{
        ...style,
        background: 'var(--color-bg-secondary)',
        border: '1px solid var(--color-border)',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = 'var(--color-border-hover)';
        e.currentTarget.style.transform = 'translateY(-2px)';
        e.currentTarget.style.boxShadow = 'var(--shadow-md)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = 'var(--color-border)';
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = 'none';
      }}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div
            className="flex items-center justify-center w-10 h-10 rounded-lg"
            style={{ background: layerConfig.bgColor }}
          >
            <layerConfig.icon size={18} style={{ color: layerConfig.color }} />
          </div>
          <div>
            <h3
              className="text-base font-medium truncate max-w-[180px]"
              style={{ color: 'var(--color-text-primary)' }}
            >
              {asset.name}
            </h3>
            <p
              className="text-xs"
              style={{ color: 'var(--color-text-muted)' }}
            >
              {asset.schema ? `${asset.schema}` : asset.layer}
            </p>
          </div>
        </div>
        <FaChevronRight
          className="opacity-0 group-hover:opacity-100 transition-opacity"
          size={12}
          style={{ color: 'var(--color-text-muted)' }}
        />
      </div>

      {/* Description */}
      {asset.description && (
        <p
          className="text-sm mb-3 line-clamp-2"
          style={{ color: 'var(--color-text-tertiary)' }}
        >
          {asset.description}
        </p>
      )}

      {/* Badges */}
      <div className="flex flex-wrap items-center gap-2">
        <PlatformBadge platform={asset.platform} size="xs" />
        {asset.materialization && (
          <MaterializationBadge materialization={asset.materialization} size="xs" />
        )}
      </div>

      {/* Column count */}
      {asset.columns?.length > 0 && (
        <div
          className="flex items-center gap-1.5 mt-3 pt-3"
          style={{ borderTop: '1px solid var(--color-border)' }}
        >
          <FaColumns size={12} style={{ color: 'var(--color-text-muted)' }} />
          <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
            {asset.columns.length} columns
          </span>
        </div>
      )}
    </div>
  );
};

// Asset Row Component (for list view)
const AssetRow = ({ asset, onClick, style }) => {
  const layerConfig = getLayerConfig(asset.layer);
  const platformConfig = getPlatformConfig(asset.platform);

  return (
    <div
      onClick={onClick}
      className="group flex items-center gap-4 p-4 rounded-xl cursor-pointer transition-all duration-200 animate-slide-up"
      style={{
        ...style,
        background: 'var(--color-bg-secondary)',
        border: '1px solid var(--color-border)',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = 'var(--color-border-hover)';
        e.currentTarget.style.background = 'var(--color-surface-hover)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = 'var(--color-border)';
        e.currentTarget.style.background = 'var(--color-bg-secondary)';
      }}
    >
      {/* Icon */}
      <div
        className="flex items-center justify-center w-10 h-10 rounded-lg flex-shrink-0"
        style={{ background: layerConfig.bgColor }}
      >
        <layerConfig.icon size={18} style={{ color: layerConfig.color }} />
      </div>

      {/* Name & Description */}
      <div className="flex-1 min-w-0">
        <h3
          className="text-sm font-medium truncate"
          style={{ color: 'var(--color-text-primary)' }}
        >
          {asset.name}
        </h3>
        <p
          className="text-xs truncate"
          style={{ color: 'var(--color-text-muted)' }}
        >
          {asset.description || `${asset.database || ''}${asset.schema ? '.' + asset.schema : ''}`}
        </p>
      </div>

      {/* Badges */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <LayerBadge layer={asset.layer} size="xs" showIcon={false} />
        <PlatformBadge platform={asset.platform} size="xs" />
        {asset.materialization && (
          <MaterializationBadge materialization={asset.materialization} size="xs" />
        )}
      </div>

      {/* Arrow */}
      <FaChevronRight
        className="opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
        size={12}
        style={{ color: 'var(--color-text-muted)' }}
      />
    </div>
  );
};

export default AssetBrowserPage;
