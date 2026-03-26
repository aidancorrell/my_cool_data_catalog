import React, { useState, useEffect } from "react";
import Layout from "../components/Layout";
import LineageGraph from "../components/LineageGraph";
import Select from "react-select";
import { FaProjectDiagram, FaArrowRight } from "react-icons/fa";

const LineagePage = () => {
  const [models, setModels] = useState([]);
  const [startNode, setStartNode] = useState(null);
  const [endNode, setEndNode] = useState(null);
  const [lineageData, setLineageData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    fetch("http://127.0.0.1:3000/models")
      .then((response) => response.json())
      .then((data) => setModels(data));
  }, []);

  useEffect(() => {
    if (startNode && endNode) {
      setIsLoading(true);
      fetch(`http://127.0.0.1:3000/lineage/${startNode}/${endNode}`)
        .then((response) => response.json())
        .then((data) => {
          setLineageData(data);
          setIsLoading(false);
        })
        .catch(() => setIsLoading(false));
    }
  }, [startNode, endNode]);

  // Custom styles for react-select to match our dark theme
  const selectStyles = {
    control: (base, state) => ({
      ...base,
      background: 'var(--color-bg-tertiary)',
      borderColor: state.isFocused ? 'var(--color-accent)' : 'var(--color-border)',
      boxShadow: state.isFocused ? '0 0 0 3px var(--color-accent-muted)' : 'none',
      borderRadius: '10px',
      minHeight: '44px',
      '&:hover': {
        borderColor: 'var(--color-border-hover)',
      },
    }),
    menu: (base) => ({
      ...base,
      background: 'var(--color-bg-elevated)',
      border: '1px solid var(--color-border)',
      borderRadius: '10px',
      boxShadow: 'var(--shadow-lg)',
      overflow: 'hidden',
      zIndex: 50,
    }),
    menuList: (base) => ({
      ...base,
      padding: '4px',
    }),
    option: (base, state) => ({
      ...base,
      background: state.isSelected
        ? 'var(--color-accent-muted)'
        : state.isFocused
        ? 'var(--color-surface-hover)'
        : 'transparent',
      color: state.isSelected ? 'var(--color-accent)' : 'var(--color-text-secondary)',
      borderRadius: '6px',
      cursor: 'pointer',
      '&:active': {
        background: 'var(--color-surface-active)',
      },
    }),
    singleValue: (base) => ({
      ...base,
      color: 'var(--color-text-primary)',
    }),
    placeholder: (base) => ({
      ...base,
      color: 'var(--color-text-muted)',
    }),
    input: (base) => ({
      ...base,
      color: 'var(--color-text-primary)',
    }),
    indicatorSeparator: (base) => ({
      ...base,
      background: 'var(--color-border)',
    }),
    dropdownIndicator: (base) => ({
      ...base,
      color: 'var(--color-text-tertiary)',
      '&:hover': {
        color: 'var(--color-text-secondary)',
      },
    }),
    clearIndicator: (base) => ({
      ...base,
      color: 'var(--color-text-tertiary)',
      '&:hover': {
        color: 'var(--color-text-secondary)',
      },
    }),
  };

  return (
    <Layout>
      <div className="p-6 lg:p-8 animate-fade-in">
        {/* Page Header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <div
              className="flex items-center justify-center w-10 h-10 rounded-xl"
              style={{
                background: 'linear-gradient(135deg, var(--color-accent) 0%, #6366f1 100%)',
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
                Data Lineage
              </h1>
              <p
                className="text-sm"
                style={{ color: 'var(--color-text-tertiary)' }}
              >
                Visualize data flow between models
              </p>
            </div>
          </div>
        </div>

        {/* Selection Panel */}
        <div
          className="p-5 mb-6 animate-slide-up"
          style={{
            background: 'var(--color-bg-secondary)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)',
          }}
        >
          <div className="flex flex-col lg:flex-row items-start lg:items-center gap-4">
            <div className="flex-1 w-full lg:w-auto">
              <label
                className="block text-xs font-medium uppercase tracking-wider mb-2"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Start Node
              </label>
              <Select
                options={models.map((model) => ({ value: model, label: model }))}
                onChange={(option) => setStartNode(option?.value)}
                placeholder="Select upstream model..."
                isClearable
                styles={selectStyles}
              />
            </div>

            <div
              className="hidden lg:flex items-center justify-center w-10 h-10 rounded-full mt-6"
              style={{
                background: 'var(--color-surface)',
                color: 'var(--color-text-muted)',
              }}
            >
              <FaArrowRight size={14} />
            </div>

            <div className="flex-1 w-full lg:w-auto">
              <label
                className="block text-xs font-medium uppercase tracking-wider mb-2"
                style={{ color: 'var(--color-text-muted)' }}
              >
                End Node
              </label>
              <Select
                options={models.map((model) => ({ value: model, label: model }))}
                onChange={(option) => setEndNode(option?.value)}
                placeholder="Select downstream model..."
                isClearable
                styles={selectStyles}
              />
            </div>
          </div>
        </div>

        {/* Graph Container */}
        <div
          className="animate-slide-up stagger-2"
          style={{
            background: 'var(--color-bg-secondary)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)',
            overflow: 'hidden',
          }}
        >
          {isLoading ? (
            <div
              className="flex items-center justify-center"
              style={{ height: '600px' }}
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
          ) : lineageData ? (
            <LineageGraph lineageData={lineageData} models={models} />
          ) : (
            <div
              className="flex flex-col items-center justify-center"
              style={{ height: '600px' }}
            >
              <div
                className="flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
                style={{
                  background: 'var(--color-surface)',
                  color: 'var(--color-text-muted)',
                }}
              >
                <FaProjectDiagram size={28} />
              </div>
              <p
                className="text-lg font-medium mb-1"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                Select nodes to visualize
              </p>
              <p
                className="text-sm"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Choose a start and end node to see the data lineage graph
              </p>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default LineagePage;
