import React, { useState, useEffect } from "react";
import CytoscapeComponent from "react-cytoscapejs";
import { useNavigate } from "react-router-dom";
import dagre from "cytoscape-dagre";
import cytoscape from "cytoscape";
import { FaTimes, FaExternalLinkAlt, FaEye, FaDatabase, FaColumns, FaTags, FaKey } from "react-icons/fa";

// Register the dagre layout
cytoscape.use(dagre);

const LineageGraph = ({ lineageData }) => {
  const [graphElements, setGraphElements] = useState([]);
  const [selectedModel, setSelectedModel] = useState(null);
  const [modelDetails, setModelDetails] = useState(null);
  const [cyInstance, setCyInstance] = useState(null);
  const [materializationData, setMaterializationData] = useState({});
  const [highlightMaterialization, setHighlightMaterialization] = useState(false);

  const navigate = useNavigate();

  // Fetch materialization details from the manifest API
  useEffect(() => {
    const fetchMaterializationData = async () => {
      try {
        const response = await fetch("http://127.0.0.1:3000/manifest");
        const manifest = await response.json();

        const materializations = {};
        Object.entries(manifest.nodes).forEach(([key, value]) => {
          materializations[value.name] = value.config.materialized;
        });

        setMaterializationData(materializations);
      } catch (error) {
        console.error("Error fetching manifest data:", error);
      }
    };

    fetchMaterializationData();
  }, []);

  // Prepare graph data based on lineageData
  useEffect(() => {
    if (!lineageData || !lineageData.models) {
      console.error("Invalid lineage data:", lineageData);
      return;
    }

    const nodes = lineageData.models.map((model) => ({
      data: {
        id: model.name,
        label: model.name,
        materialized: materializationData[model.name] || "unknown"
      },
    }));

    const edges = lineageData.models.flatMap((model) =>
      (model.depends_on?.nodes || [])
        .map((dependency) => dependency.split(".").pop())
        .map((dependency) => ({
          data: { source: dependency, target: model.name },
        }))
    );

    setGraphElements([...nodes, ...edges]);
  }, [lineageData, materializationData]);

  // Apply layout after elements are set and Cytoscape instance is ready
  useEffect(() => {
    if (cyInstance && graphElements.length > 0) {
      const layout = cyInstance.layout({
        name: "dagre",
        rankDir: "LR",
        nodeSep: 60,
        edgeSep: 15,
        rankSep: 120,
        fit: true,
        padding: 40,
        animate: true,
        animationDuration: 800,
        animationEasing: "ease-out-cubic",
      });
      layout.run();
    }
  }, [cyInstance, graphElements]);

  const fetchModelDetails = async (modelName) => {
    try {
      const response = await fetch(`http://127.0.0.1:3000/model_docs/${modelName}`);
      const data = await response.json();
      setModelDetails(data);
    } catch (error) {
      console.error("Failed to fetch model details:", error);
    }
  };

  // Materialization-based colors - refined palette
  const materializationColors = {
    table: { bg: "#f59e0b", text: "#fef3c7" },      // Amber
    view: { bg: "#22c55e", text: "#dcfce7" },       // Green
    ephemeral: { bg: "#3b82f6", text: "#dbeafe" }, // Blue
    incremental: { bg: "#ef4444", text: "#fee2e2" }, // Red
    unknown: { bg: "#71717a", text: "#e4e4e7" },   // Gray
  };

  // Stylesheet for Cytoscape graph - modern dark theme
  const getStylesheet = () => [
    {
      selector: "node",
      style: {
        "background-color": (ele) =>
          highlightMaterialization
            ? materializationColors[ele.data("materialized")]?.bg || materializationColors.unknown.bg
            : "#1f1f23",
        shape: "round-rectangle",
        label: (ele) =>
          highlightMaterialization
            ? `${ele.data("id")}\n${ele.data("materialized")}`
            : ele.data("id"),
        width: "label",
        height: "label",
        padding: "14px",
        "border-width": 2,
        "border-color": highlightMaterialization
          ? (ele) => materializationColors[ele.data("materialized")]?.bg || materializationColors.unknown.bg
          : "rgba(255, 255, 255, 0.15)",
        "font-size": 12,
        "font-weight": 500,
        "text-valign": "center",
        "text-halign": "center",
        "text-wrap": "wrap",
        "text-max-width": "120px",
        color: highlightMaterialization
          ? (ele) => materializationColors[ele.data("materialized")]?.text || materializationColors.unknown.text
          : "#fafafa",
        "text-outline-width": 0,
        "overlay-opacity": 0,
        "transition-property": "background-color, border-color",
        "transition-duration": "200ms",
      },
    },
    {
      selector: "edge",
      style: {
        width: 2,
        "line-color": "rgba(255, 255, 255, 0.2)",
        "target-arrow-color": "rgba(255, 255, 255, 0.3)",
        "target-arrow-shape": "triangle",
        "arrow-scale": 1.2,
        "curve-style": "bezier",
        "line-style": "solid",
        opacity: 0.8,
      },
    },
    {
      selector: "node:selected",
      style: {
        "background-color": "#3b82f6",
        "border-color": "#60a5fa",
        "border-width": 3,
        color: "#ffffff",
      },
    },
    {
      selector: "edge:selected",
      style: {
        "line-color": "#3b82f6",
        "target-arrow-color": "#3b82f6",
        width: 3,
        opacity: 1,
      },
    },
    {
      selector: "node:active",
      style: {
        "overlay-opacity": 0,
      },
    },
  ];

  const getMaterializationStyle = (type) => {
    const colors = {
      table: { bg: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b' },
      view: { bg: 'rgba(34, 197, 94, 0.15)', color: '#22c55e' },
      incremental: { bg: 'rgba(239, 68, 68, 0.15)', color: '#ef4444' },
      ephemeral: { bg: 'rgba(59, 130, 246, 0.15)', color: '#3b82f6' },
    };
    return colors[type] || { bg: 'var(--color-surface)', color: 'var(--color-text-tertiary)' };
  };

  return (
    <div style={{ position: "relative" }}>
      {/* Controls Panel */}
      <div
        className="absolute left-4 top-4 z-10 animate-fade-in"
        style={{
          background: 'var(--color-bg-elevated)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-lg)',
          padding: '16px',
          minWidth: '200px',
        }}
      >
        <div className="flex items-center justify-between mb-3">
          <span
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: 'var(--color-text-muted)' }}
          >
            Display Options
          </span>
        </div>

        <button
          onClick={() => setHighlightMaterialization(!highlightMaterialization)}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg transition-all duration-200"
          style={{
            background: highlightMaterialization ? 'var(--color-accent-muted)' : 'transparent',
            border: 'none',
            cursor: 'pointer',
          }}
          onMouseEnter={(e) => {
            if (!highlightMaterialization) {
              e.currentTarget.style.background = 'var(--color-surface-hover)';
            }
          }}
          onMouseLeave={(e) => {
            if (!highlightMaterialization) {
              e.currentTarget.style.background = 'transparent';
            }
          }}
        >
          <span
            className="flex items-center justify-center w-8 h-8 rounded-md transition-all duration-200"
            style={{
              background: highlightMaterialization ? 'var(--color-accent)' : 'var(--color-surface)',
              color: highlightMaterialization ? 'white' : 'var(--color-text-tertiary)',
            }}
          >
            <FaEye size={14} />
          </span>
          <span
            className="text-sm font-medium"
            style={{
              color: highlightMaterialization ? 'var(--color-accent)' : 'var(--color-text-secondary)',
            }}
          >
            Materialization
          </span>
        </button>

        {/* Legend */}
        {highlightMaterialization && (
          <div
            className="mt-4 pt-4 animate-fade-in"
            style={{ borderTop: '1px solid var(--color-border)' }}
          >
            <span
              className="text-xs font-semibold uppercase tracking-wider block mb-3"
              style={{ color: 'var(--color-text-muted)' }}
            >
              Legend
            </span>
            <div className="space-y-2">
              {Object.entries(materializationColors).map(([type, colors]) => (
                <div key={type} className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-sm"
                    style={{ background: colors.bg }}
                  />
                  <span
                    className="text-xs capitalize"
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    {type}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Graph Canvas */}
      <CytoscapeComponent
        elements={graphElements}
        style={{
          width: "100%",
          height: "600px",
          background: "var(--color-bg-primary)",
        }}
        cy={(cy) => {
          setCyInstance(cy);
          cy.on("tap", "node", (evt) => {
            const nodeId = evt.target.id();
            setSelectedModel(nodeId);
            fetchModelDetails(nodeId);
          });
          cy.on("tap", (evt) => {
            if (evt.target === cy) {
              setSelectedModel(null);
              setModelDetails(null);
            }
          });
        }}
        stylesheet={getStylesheet()}
      />

      {/* Detail Panel */}
      {selectedModel && modelDetails && (
        <div
          className="absolute right-4 top-4 z-10 animate-scale-in"
          style={{
            background: 'var(--color-bg-elevated)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)',
            width: '320px',
            maxHeight: 'calc(100% - 32px)',
            overflow: 'hidden',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          {/* Panel Header */}
          <div
            className="flex items-center justify-between p-4"
            style={{ borderBottom: '1px solid var(--color-border)' }}
          >
            <div className="flex items-center gap-3">
              <div
                className="flex items-center justify-center w-9 h-9 rounded-lg"
                style={{
                  background: 'linear-gradient(135deg, var(--color-accent) 0%, #6366f1 100%)',
                }}
              >
                <FaDatabase className="text-white" size={14} />
              </div>
              <div>
                <h3
                  className="text-sm font-semibold truncate"
                  style={{ color: 'var(--color-text-primary)', maxWidth: '180px' }}
                >
                  {modelDetails.general.name}
                </h3>
                <span
                  className="text-xs"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  Model Details
                </span>
              </div>
            </div>
            <button
              onClick={() => {
                setSelectedModel(null);
                setModelDetails(null);
              }}
              className="flex items-center justify-center w-8 h-8 rounded-lg transition-all duration-200"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--color-text-muted)',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'var(--color-surface-hover)';
                e.currentTarget.style.color = 'var(--color-text-secondary)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.color = 'var(--color-text-muted)';
              }}
            >
              <FaTimes size={14} />
            </button>
          </div>

          {/* Panel Content */}
          <div
            className="p-4 overflow-y-auto"
            style={{ maxHeight: 'calc(600px - 120px)' }}
          >
            {/* Description */}
            {modelDetails.general.description && (
              <div className="mb-4">
                <p
                  className="text-sm"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {modelDetails.general.description}
                </p>
              </div>
            )}

            {/* Metadata */}
            <div className="space-y-3 mb-4">
              <div
                className="flex items-center justify-between p-3 rounded-lg"
                style={{ background: 'var(--color-surface)' }}
              >
                <span
                  className="text-xs font-medium uppercase tracking-wider"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  Materialized
                </span>
                <span
                  className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium"
                  style={getMaterializationStyle(modelDetails.general.materialized)}
                >
                  {modelDetails.general.materialized}
                </span>
              </div>

              <div
                className="flex items-center justify-between p-3 rounded-lg"
                style={{ background: 'var(--color-surface)' }}
              >
                <span
                  className="text-xs font-medium uppercase tracking-wider"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  Schema
                </span>
                <span
                  className="text-xs font-mono"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {modelDetails.general.schema}
                </span>
              </div>

              <div
                className="flex items-center justify-between p-3 rounded-lg"
                style={{ background: 'var(--color-surface)' }}
              >
                <span
                  className="text-xs font-medium uppercase tracking-wider"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  Database
                </span>
                <span
                  className="text-xs font-mono"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {modelDetails.general.database}
                </span>
              </div>
            </div>

            {/* Primary Keys */}
            {modelDetails.general.primary_keys?.length > 0 && (
              <div className="mb-4">
                <div className="flex items-center gap-2 mb-2">
                  <FaKey size={12} style={{ color: 'var(--color-text-muted)' }} />
                  <span
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    Primary Keys
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {modelDetails.general.primary_keys.map((key) => (
                    <span
                      key={key}
                      className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono"
                      style={{
                        background: 'var(--color-surface)',
                        color: 'var(--color-text-secondary)',
                      }}
                    >
                      {key}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Tags */}
            {modelDetails.general.tags?.length > 0 && (
              <div className="mb-4">
                <div className="flex items-center gap-2 mb-2">
                  <FaTags size={12} style={{ color: 'var(--color-text-muted)' }} />
                  <span
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    Tags
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {modelDetails.general.tags.map((tag) => (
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
            <div className="mb-4">
              <div className="flex items-center gap-2 mb-2">
                <FaColumns size={12} style={{ color: 'var(--color-text-muted)' }} />
                <span
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  Columns ({modelDetails.columns.length})
                </span>
              </div>
              <div
                className="rounded-lg overflow-hidden"
                style={{
                  background: 'var(--color-surface)',
                  maxHeight: '150px',
                  overflowY: 'auto',
                }}
              >
                {modelDetails.columns.slice(0, 5).map((col, index) => (
                  <div
                    key={col.name}
                    className="flex items-center justify-between px-3 py-2"
                    style={{
                      borderBottom: index < Math.min(modelDetails.columns.length - 1, 4)
                        ? '1px solid var(--color-border)'
                        : 'none',
                    }}
                  >
                    <span
                      className="text-xs font-medium truncate"
                      style={{ color: 'var(--color-text-primary)', maxWidth: '140px' }}
                    >
                      {col.name}
                    </span>
                    <span
                      className="text-xs font-mono"
                      style={{ color: 'var(--color-text-muted)' }}
                    >
                      {col.type || "—"}
                    </span>
                  </div>
                ))}
                {modelDetails.columns.length > 5 && (
                  <div
                    className="px-3 py-2 text-center"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    <span className="text-xs">
                      +{modelDetails.columns.length - 5} more columns
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Panel Footer */}
          <div
            className="p-4"
            style={{ borderTop: '1px solid var(--color-border)' }}
          >
            <button
              onClick={() => navigate(`/model-details/${selectedModel}`)}
              className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg transition-all duration-200"
              style={{
                background: 'var(--color-accent)',
                border: 'none',
                color: 'white',
                cursor: 'pointer',
                fontSize: '0.875rem',
                fontWeight: 500,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'var(--color-accent-hover)';
                e.currentTarget.style.transform = 'translateY(-1px)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'var(--color-accent)';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              View Full Details
              <FaExternalLinkAlt size={12} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default LineageGraph;
