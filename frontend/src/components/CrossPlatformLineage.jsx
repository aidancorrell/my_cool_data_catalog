// src/components/CrossPlatformLineage.jsx
// Enhanced cross-platform lineage visualization with platform-aware styling

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import CytoscapeComponent from 'react-cytoscapejs';
import { useNavigate } from 'react-router-dom';
import dagre from 'cytoscape-dagre';
import cytoscape from 'cytoscape';
import {
  FaTimes,
  FaExternalLinkAlt,
  FaDatabase,
  FaCogs,
  FaChartLine,
  FaColumns,
  FaTags,
  FaKey,
  FaArrowUp,
  FaArrowDown,
  FaExpand,
  FaCompress,
  FaFilter,
  FaLayerGroup,
} from 'react-icons/fa';
import { api, legacyApi } from '../services/api';
import { getPlatformConfig, PlatformBadge } from './PlatformIcon';
import { LayerBadge, MaterializationBadge, getLayerConfig, getMaterializationConfig } from './AssetBadges';

// Register the dagre layout
cytoscape.use(dagre);

// Layer colors and configurations
const layerColors = {
  source: { primary: '#22c55e', bg: 'rgba(34, 197, 94, 0.2)', border: 'rgba(34, 197, 94, 0.5)' },
  transformation: { primary: '#3b82f6', bg: 'rgba(59, 130, 246, 0.2)', border: 'rgba(59, 130, 246, 0.5)' },
  exposure: { primary: '#f59e0b', bg: 'rgba(245, 158, 11, 0.2)', border: 'rgba(245, 158, 11, 0.5)' },
  unknown: { primary: '#71717a', bg: 'rgba(113, 113, 122, 0.2)', border: 'rgba(113, 113, 122, 0.5)' },
};

const CrossPlatformLineage = ({
  initialAssetId = null,
  showControls = true,
  height = '700px',
}) => {
  const [graphElements, setGraphElements] = useState([]);
  const [assets, setAssets] = useState({});
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [assetDetails, setAssetDetails] = useState(null);
  const [cyInstance, setCyInstance] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // View options
  const [colorBy, setColorBy] = useState('layer'); // layer, platform, materialization
  const [highlightMode, setHighlightMode] = useState(null); // null, upstream, downstream
  const [layerFilter, setLayerFilter] = useState({ source: true, transformation: true, exposure: true });
  const [isFullscreen, setIsFullscreen] = useState(false);

  const navigate = useNavigate();

  // Fetch lineage data from API (try v2 first, fallback to legacy)
  const fetchLineageData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Try v2 API first
      const [assetsData, lineageData] = await Promise.all([
        api.getAssets(),
        api.getFullLineage(),
      ]);

      // Build asset lookup map
      const assetMap = {};
      assetsData.forEach((asset) => {
        assetMap[asset.id] = asset;
      });
      setAssets(assetMap);

      // Build graph elements
      const nodes = assetsData
        .filter((asset) => {
          const layer = asset.layer?.toLowerCase() || 'transformation';
          return layerFilter[layer] !== false;
        })
        .map((asset) => {
          const platform = getPlatformConfig(asset.platform);
          const layer = asset.layer?.toLowerCase() || 'transformation';

          return {
            data: {
              id: asset.id,
              label: asset.name,
              platform: asset.platform,
              platformColor: platform.color,
              layer: layer,
              assetType: asset.asset_type,
              materialization: asset.materialization,
              description: asset.description,
            },
          };
        });

      const edges = lineageData.edges
        .filter((edge) => {
          const sourceAsset = assetMap[edge.source];
          const targetAsset = assetMap[edge.target];
          if (!sourceAsset || !targetAsset) return false;

          const sourceLayer = sourceAsset.layer?.toLowerCase() || 'transformation';
          const targetLayer = targetAsset.layer?.toLowerCase() || 'transformation';
          return layerFilter[sourceLayer] !== false && layerFilter[targetLayer] !== false;
        })
        .map((edge) => ({
          data: {
            source: edge.source,
            target: edge.target,
            edgeType: edge.edge_type,
          },
        }));

      setGraphElements([...nodes, ...edges]);
    } catch (v2Error) {
      console.log('V2 API not available, falling back to legacy:', v2Error.message);

      // Fallback to legacy API
      try {
        const [models, manifest] = await Promise.all([
          legacyApi.getModels(),
          legacyApi.getManifest(),
        ]);

        // Convert legacy data to unified format
        const assetMap = {};
        const nodes = [];
        const edges = [];

        models.forEach((modelName) => {
          const manifestNode = manifest.nodes[`model.jaffle_shop.${modelName}`] || {};
          const assetId = `dbt.${modelName}`;

          const asset = {
            id: assetId,
            name: modelName,
            platform: 'dbt',
            layer: 'transformation',
            asset_type: 'model',
            materialization: manifestNode.config?.materialized || 'view',
            description: manifestNode.description || '',
          };

          assetMap[assetId] = asset;

          if (layerFilter.transformation) {
            nodes.push({
              data: {
                id: assetId,
                label: modelName,
                platform: 'dbt',
                platformColor: '#FF694B',
                layer: 'transformation',
                assetType: 'model',
                materialization: asset.materialization,
                description: asset.description,
              },
            });
          }

          // Process dependencies
          const deps = manifestNode.depends_on?.nodes || [];
          deps.forEach((dep) => {
            const depName = dep.split('.').pop();
            const sourceId = `dbt.${depName}`;
            edges.push({
              data: { source: sourceId, target: assetId, edgeType: 'depends_on' },
            });
          });
        });

        setAssets(assetMap);
        setGraphElements([...nodes, ...edges]);
      } catch (legacyError) {
        setError('Failed to load lineage data');
        console.error('Legacy API error:', legacyError);
      }
    } finally {
      setIsLoading(false);
    }
  }, [layerFilter]);

  useEffect(() => {
    fetchLineageData();
  }, [fetchLineageData]);

  // Apply layout after elements are set
  useEffect(() => {
    if (cyInstance && graphElements.length > 0) {
      const layout = cyInstance.layout({
        name: 'dagre',
        rankDir: 'LR',
        nodeSep: 50,
        edgeSep: 20,
        rankSep: 100,
        fit: true,
        padding: 50,
        animate: true,
        animationDuration: 600,
        animationEasing: 'ease-out-cubic',
      });
      layout.run();

      // If there's an initial asset, select and center on it
      if (initialAssetId) {
        const node = cyInstance.getElementById(initialAssetId);
        if (node.length > 0) {
          cyInstance.center(node);
          setSelectedAsset(initialAssetId);
          fetchAssetDetails(initialAssetId);
        }
      }
    }
  }, [cyInstance, graphElements, initialAssetId]);

  // Fetch detailed asset information
  const fetchAssetDetails = async (assetId) => {
    try {
      const details = await api.getAsset(assetId);
      setAssetDetails(details);
    } catch (err) {
      // Fallback: use the data we already have
      const asset = assets[assetId];
      if (asset) {
        setAssetDetails({
          ...asset,
          columns: [],
          tags: asset.tags || [],
        });
      }
    }
  };

  // Highlight upstream/downstream nodes
  const highlightLineage = useCallback((nodeId, direction) => {
    if (!cyInstance || !nodeId) return;

    // Reset all styles first
    cyInstance.elements().removeClass('highlighted dimmed');

    if (!direction) {
      setHighlightMode(null);
      return;
    }

    setHighlightMode(direction);

    const node = cyInstance.getElementById(nodeId);
    if (!node.length) return;

    let connected;
    if (direction === 'upstream') {
      connected = node.predecessors().union(node);
    } else if (direction === 'downstream') {
      connected = node.successors().union(node);
    } else {
      connected = node.predecessors().union(node.successors()).union(node);
    }

    cyInstance.elements().addClass('dimmed');
    connected.removeClass('dimmed').addClass('highlighted');
  }, [cyInstance]);

  // Get node color based on colorBy mode
  const getNodeColor = useCallback((data) => {
    if (colorBy === 'platform') {
      return getPlatformConfig(data.platform).color;
    } else if (colorBy === 'materialization') {
      return getMaterializationConfig(data.materialization).color;
    } else {
      return layerColors[data.layer]?.primary || layerColors.unknown.primary;
    }
  }, [colorBy]);

  // Get node background based on colorBy mode
  const getNodeBg = useCallback((data) => {
    if (colorBy === 'platform') {
      return getPlatformConfig(data.platform).bgColor;
    } else if (colorBy === 'materialization') {
      return getMaterializationConfig(data.materialization).bgColor;
    } else {
      return layerColors[data.layer]?.bg || layerColors.unknown.bg;
    }
  }, [colorBy]);

  // Cytoscape stylesheet
  const stylesheet = useMemo(() => [
    {
      selector: 'node',
      style: {
        shape: 'round-rectangle',
        label: 'data(label)',
        width: 'label',
        height: 'label',
        padding: '12px',
        'background-color': (ele) => getNodeBg(ele.data()),
        'border-width': 2,
        'border-color': (ele) => getNodeColor(ele.data()),
        'font-size': 11,
        'font-weight': 500,
        'text-valign': 'center',
        'text-halign': 'center',
        color: (ele) => getNodeColor(ele.data()),
        'text-outline-width': 0,
        'overlay-opacity': 0,
        'transition-property': 'background-color, border-color, opacity',
        'transition-duration': '200ms',
      },
    },
    {
      selector: 'node.highlighted',
      style: {
        'border-width': 3,
        'z-index': 999,
      },
    },
    {
      selector: 'node.dimmed',
      style: {
        opacity: 0.25,
      },
    },
    {
      selector: 'edge',
      style: {
        width: 2,
        'line-color': 'rgba(255, 255, 255, 0.15)',
        'target-arrow-color': 'rgba(255, 255, 255, 0.25)',
        'target-arrow-shape': 'triangle',
        'arrow-scale': 1,
        'curve-style': 'bezier',
        opacity: 0.8,
      },
    },
    {
      selector: 'edge.highlighted',
      style: {
        'line-color': 'var(--color-accent)',
        'target-arrow-color': 'var(--color-accent)',
        width: 3,
        opacity: 1,
      },
    },
    {
      selector: 'edge.dimmed',
      style: {
        opacity: 0.1,
      },
    },
    {
      selector: 'node:selected',
      style: {
        'background-color': 'var(--color-accent-muted)',
        'border-color': 'var(--color-accent)',
        'border-width': 3,
        color: 'var(--color-accent)',
      },
    },
    {
      selector: 'node:active',
      style: {
        'overlay-opacity': 0,
      },
    },
  ], [colorBy, getNodeColor, getNodeBg]);

  // Layer filter toggle
  const toggleLayerFilter = (layer) => {
    setLayerFilter((prev) => ({ ...prev, [layer]: !prev[layer] }));
  };

  // Render layer filter buttons
  const renderLayerFilters = () => (
    <div className="flex items-center gap-2">
      {Object.entries(layerColors).filter(([key]) => key !== 'unknown').map(([layer, colors]) => (
        <button
          key={layer}
          onClick={() => toggleLayerFilter(layer)}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${
            layerFilter[layer] ? '' : 'opacity-40'
          }`}
          style={{
            background: layerFilter[layer] ? colors.bg : 'transparent',
            color: colors.primary,
            border: `1px solid ${layerFilter[layer] ? colors.border : 'var(--color-border)'}`,
          }}
        >
          {layer === 'source' && <FaDatabase size={10} />}
          {layer === 'transformation' && <FaCogs size={10} />}
          {layer === 'exposure' && <FaChartLine size={10} />}
          <span className="capitalize">{layer}</span>
        </button>
      ))}
    </div>
  );

  // Render colorBy selector
  const renderColorBySelector = () => (
    <div className="flex items-center gap-2">
      <span className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
        Color by:
      </span>
      <div
        className="flex rounded-lg p-0.5"
        style={{ background: 'var(--color-surface)' }}
      >
        {['layer', 'platform', 'materialization'].map((mode) => (
          <button
            key={mode}
            onClick={() => setColorBy(mode)}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all duration-200 ${
              colorBy === mode ? 'text-white' : ''
            }`}
            style={{
              background: colorBy === mode ? 'var(--color-accent)' : 'transparent',
              color: colorBy === mode ? 'white' : 'var(--color-text-secondary)',
            }}
          >
            {mode.charAt(0).toUpperCase() + mode.slice(1)}
          </button>
        ))}
      </div>
    </div>
  );

  if (error) {
    return (
      <div
        className="flex flex-col items-center justify-center"
        style={{ height, background: 'var(--color-bg-secondary)' }}
      >
        <p className="text-sm" style={{ color: 'var(--color-text-tertiary)' }}>
          {error}
        </p>
        <button
          onClick={fetchLineageData}
          className="mt-4 px-4 py-2 rounded-lg text-sm font-medium"
          style={{ background: 'var(--color-accent)', color: 'white' }}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div
      className={`relative ${isFullscreen ? 'fixed inset-0 z-50' : ''}`}
      style={{
        background: 'var(--color-bg-primary)',
        borderRadius: isFullscreen ? 0 : 'var(--radius-lg)',
        overflow: 'hidden',
      }}
    >
      {/* Top Controls Bar */}
      {showControls && (
        <div
          className="flex items-center justify-between px-4 py-3"
          style={{
            background: 'var(--color-bg-secondary)',
            borderBottom: '1px solid var(--color-border)',
          }}
        >
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <FaFilter size={12} style={{ color: 'var(--color-text-muted)' }} />
              <span className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                Layers:
              </span>
            </div>
            {renderLayerFilters()}
          </div>

          <div className="flex items-center gap-4">
            {renderColorBySelector()}

            <button
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="flex items-center justify-center w-8 h-8 rounded-lg transition-all duration-200"
              style={{
                background: 'var(--color-surface)',
                color: 'var(--color-text-secondary)',
              }}
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? <FaCompress size={14} /> : <FaExpand size={14} />}
            </button>
          </div>
        </div>
      )}

      {/* Loading Overlay */}
      {isLoading && (
        <div
          className="absolute inset-0 flex items-center justify-center z-20"
          style={{ background: 'rgba(0, 0, 0, 0.5)' }}
        >
          <div className="flex flex-col items-center gap-4">
            <div
              className="w-10 h-10 rounded-full border-2 border-t-transparent animate-spin"
              style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }}
            />
            <span style={{ color: 'var(--color-text-tertiary)' }}>
              Loading lineage data...
            </span>
          </div>
        </div>
      )}

      {/* Legend Panel */}
      <div
        className="absolute left-4 bottom-4 z-10 animate-fade-in"
        style={{
          background: 'var(--color-bg-elevated)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-lg)',
          padding: '12px',
          minWidth: '160px',
        }}
      >
        <span
          className="text-xs font-semibold uppercase tracking-wider block mb-2"
          style={{ color: 'var(--color-text-muted)' }}
        >
          {colorBy === 'layer' ? 'Layers' : colorBy === 'platform' ? 'Platforms' : 'Materialization'}
        </span>
        <div className="space-y-1.5">
          {colorBy === 'layer' && Object.entries(layerColors)
            .filter(([key]) => key !== 'unknown')
            .map(([layer, colors]) => (
              <div key={layer} className="flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded"
                  style={{ background: colors.primary }}
                />
                <span className="text-xs capitalize" style={{ color: 'var(--color-text-secondary)' }}>
                  {layer}
                </span>
              </div>
            ))}
          {colorBy === 'platform' && (
            <>
              {['dbt', 'postgres', 'snowflake', 'tableau', 'looker'].map((p) => {
                const config = getPlatformConfig(p);
                return (
                  <div key={p} className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded"
                      style={{ background: config.color }}
                    />
                    <span className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                      {config.name}
                    </span>
                  </div>
                );
              })}
            </>
          )}
          {colorBy === 'materialization' && (
            <>
              {['table', 'view', 'incremental', 'ephemeral'].map((m) => {
                const config = getMaterializationConfig(m);
                return (
                  <div key={m} className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded"
                      style={{ background: config.color }}
                    />
                    <span className="text-xs capitalize" style={{ color: 'var(--color-text-secondary)' }}>
                      {m}
                    </span>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>

      {/* Graph Canvas */}
      <CytoscapeComponent
        elements={graphElements}
        style={{
          width: '100%',
          height: isFullscreen ? 'calc(100vh - 52px)' : height,
          background: 'var(--color-bg-primary)',
        }}
        cy={(cy) => {
          setCyInstance(cy);
          cy.on('tap', 'node', (evt) => {
            const nodeId = evt.target.id();
            setSelectedAsset(nodeId);
            fetchAssetDetails(nodeId);
            highlightLineage(nodeId, highlightMode);
          });
          cy.on('tap', (evt) => {
            if (evt.target === cy) {
              setSelectedAsset(null);
              setAssetDetails(null);
              highlightLineage(null, null);
            }
          });
        }}
        stylesheet={stylesheet}
      />

      {/* Detail Panel */}
      {selectedAsset && (
        <div
          className="absolute right-4 top-4 z-10 animate-scale-in"
          style={{
            background: 'var(--color-bg-elevated)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)',
            width: '340px',
            maxHeight: `calc(${isFullscreen ? '100vh' : height} - 80px)`,
            overflow: 'hidden',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          {/* Panel Header */}
          <div
            className="flex items-center justify-between p-4"
            style={{ borderBottom: '1px solid var(--color-border)' }}
          >
            <div className="flex items-center gap-3 flex-1 min-w-0">
              {assetDetails && (
                <PlatformBadge platform={assetDetails.platform} size="xs" />
              )}
              <div className="min-w-0">
                <h3
                  className="text-sm font-semibold truncate"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  {assetDetails?.name || selectedAsset}
                </h3>
              </div>
            </div>
            <button
              onClick={() => {
                setSelectedAsset(null);
                setAssetDetails(null);
                highlightLineage(null, null);
              }}
              className="flex items-center justify-center w-7 h-7 rounded-md transition-all duration-200"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--color-text-muted)',
                cursor: 'pointer',
              }}
            >
              <FaTimes size={12} />
            </button>
          </div>

          {/* Panel Content */}
          <div
            className="p-4 overflow-y-auto"
            style={{ maxHeight: `calc(${isFullscreen ? '100vh' : height} - 200px)` }}
          >
            {assetDetails && (
              <>
                {/* Badges Row */}
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <LayerBadge layer={assetDetails.layer} size="xs" />
                  {assetDetails.materialization && (
                    <MaterializationBadge materialization={assetDetails.materialization} size="xs" />
                  )}
                </div>

                {/* Description */}
                {assetDetails.description && (
                  <div className="mb-4">
                    <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                      {assetDetails.description}
                    </p>
                  </div>
                )}

                {/* Impact Analysis Buttons */}
                <div className="mb-4">
                  <span
                    className="text-xs font-semibold uppercase tracking-wider block mb-2"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    Impact Analysis
                  </span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => highlightLineage(selectedAsset, highlightMode === 'upstream' ? null : 'upstream')}
                      className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-200`}
                      style={{
                        background: highlightMode === 'upstream' ? 'rgba(34, 197, 94, 0.15)' : 'var(--color-surface)',
                        color: highlightMode === 'upstream' ? '#22c55e' : 'var(--color-text-secondary)',
                        border: `1px solid ${highlightMode === 'upstream' ? 'rgba(34, 197, 94, 0.3)' : 'var(--color-border)'}`,
                      }}
                    >
                      <FaArrowUp size={10} />
                      Upstream
                    </button>
                    <button
                      onClick={() => highlightLineage(selectedAsset, highlightMode === 'downstream' ? null : 'downstream')}
                      className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-200`}
                      style={{
                        background: highlightMode === 'downstream' ? 'rgba(245, 158, 11, 0.15)' : 'var(--color-surface)',
                        color: highlightMode === 'downstream' ? '#f59e0b' : 'var(--color-text-secondary)',
                        border: `1px solid ${highlightMode === 'downstream' ? 'rgba(245, 158, 11, 0.3)' : 'var(--color-border)'}`,
                      }}
                    >
                      <FaArrowDown size={10} />
                      Downstream
                    </button>
                  </div>
                </div>

                {/* Metadata */}
                <div className="space-y-2 mb-4">
                  {assetDetails.schema && (
                    <div
                      className="flex items-center justify-between p-2.5 rounded-lg"
                      style={{ background: 'var(--color-surface)' }}
                    >
                      <span className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                        Schema
                      </span>
                      <span className="text-xs font-mono" style={{ color: 'var(--color-text-secondary)' }}>
                        {assetDetails.schema}
                      </span>
                    </div>
                  )}
                  {assetDetails.database && (
                    <div
                      className="flex items-center justify-between p-2.5 rounded-lg"
                      style={{ background: 'var(--color-surface)' }}
                    >
                      <span className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                        Database
                      </span>
                      <span className="text-xs font-mono" style={{ color: 'var(--color-text-secondary)' }}>
                        {assetDetails.database}
                      </span>
                    </div>
                  )}
                  {assetDetails.owner && (
                    <div
                      className="flex items-center justify-between p-2.5 rounded-lg"
                      style={{ background: 'var(--color-surface)' }}
                    >
                      <span className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                        Owner
                      </span>
                      <span className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                        {assetDetails.owner}
                      </span>
                    </div>
                  )}
                </div>

                {/* Tags */}
                {assetDetails.tags?.length > 0 && (
                  <div className="mb-4">
                    <div className="flex items-center gap-2 mb-2">
                      <FaTags size={10} style={{ color: 'var(--color-text-muted)' }} />
                      <span
                        className="text-xs font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--color-text-muted)' }}
                      >
                        Tags
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {assetDetails.tags.map((tag) => (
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
                      ))}
                    </div>
                  </div>
                )}

                {/* Columns Preview */}
                {assetDetails.columns?.length > 0 && (
                  <div className="mb-4">
                    <div className="flex items-center gap-2 mb-2">
                      <FaColumns size={10} style={{ color: 'var(--color-text-muted)' }} />
                      <span
                        className="text-xs font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--color-text-muted)' }}
                      >
                        Columns ({assetDetails.columns.length})
                      </span>
                    </div>
                    <div
                      className="rounded-lg overflow-hidden"
                      style={{ background: 'var(--color-surface)', maxHeight: '120px', overflowY: 'auto' }}
                    >
                      {assetDetails.columns.slice(0, 5).map((col, index) => (
                        <div
                          key={col.name || col}
                          className="flex items-center justify-between px-2.5 py-1.5"
                          style={{
                            borderBottom: index < Math.min(assetDetails.columns.length - 1, 4)
                              ? '1px solid var(--color-border)'
                              : 'none',
                          }}
                        >
                          <span
                            className="text-xs font-medium truncate"
                            style={{ color: 'var(--color-text-primary)', maxWidth: '120px' }}
                          >
                            {col.name || col}
                          </span>
                          <span className="text-xs font-mono" style={{ color: 'var(--color-text-muted)' }}>
                            {col.type || col.data_type || ''}
                          </span>
                        </div>
                      ))}
                      {assetDetails.columns.length > 5 && (
                        <div className="px-2.5 py-1.5 text-center">
                          <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                            +{assetDetails.columns.length - 5} more
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Panel Footer */}
          <div className="p-4" style={{ borderTop: '1px solid var(--color-border)' }}>
            <button
              onClick={() => navigate(`/assets/${encodeURIComponent(selectedAsset)}`)}
              className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg transition-all duration-200"
              style={{
                background: 'var(--color-accent)',
                border: 'none',
                color: 'white',
                cursor: 'pointer',
                fontSize: '0.875rem',
                fontWeight: 500,
              }}
            >
              View Full Details
              <FaExternalLinkAlt size={10} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CrossPlatformLineage;
