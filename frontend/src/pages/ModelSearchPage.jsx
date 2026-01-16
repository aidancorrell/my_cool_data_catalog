import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import { FaSearch, FaTable, FaColumns, FaTags, FaChevronRight, FaDatabase } from "react-icons/fa";

const ModelSearchPage = () => {
  const [models, setModels] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFilters, setSelectedFilters] = useState({
    name: true,
    column: false,
    tag: false,
  });
  const [isLoading, setIsLoading] = useState(true);

  const navigate = useNavigate();

  useEffect(() => {
    fetch("http://127.0.0.1:3000/manifest")
      .then((response) => response.json())
      .then((data) => {
        if (data.nodes) {
          setModels(Object.values(data.nodes));
        }
        setIsLoading(false);
      })
      .catch((err) => {
        console.error("Failed to fetch manifest:", err);
        setIsLoading(false);
      });
  }, []);

  const handleSelectModel = (selectedModel) => {
    navigate(`/model-details/${selectedModel}`);
    setSearchTerm("");
  };

  const handleFilterChange = (filter) => {
    setSelectedFilters((prev) => ({
      ...prev,
      [filter]: !prev[filter],
    }));
  };

  const filteredModels = models.filter((model) => {
    if (!searchTerm) return false;

    return (
      (selectedFilters.name &&
        model.name?.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (selectedFilters.column &&
        Object.values(model.columns || {}).some((col) =>
          col.name?.toLowerCase().includes(searchTerm.toLowerCase())
        )) ||
      (selectedFilters.tag &&
        (model.tags || []).some((tag) =>
          tag.toLowerCase().includes(searchTerm.toLowerCase())
        ))
    );
  });

  const filterItems = [
    { key: "name", label: "Model Name", icon: FaTable },
    { key: "column", label: "Column Name", icon: FaColumns },
    { key: "tag", label: "Tags", icon: FaTags },
  ];

  return (
    <Layout>
      <div className="flex h-full">
        {/* Sidebar Filters */}
        <aside
          className="w-64 flex-shrink-0 p-5 animate-slide-in"
          style={{
            background: 'var(--color-bg-secondary)',
            borderRight: '1px solid var(--color-border)',
          }}
        >
          <div className="mb-6">
            <h2
              className="text-xs font-semibold uppercase tracking-wider mb-4"
              style={{ color: 'var(--color-text-muted)' }}
            >
              Search Filters
            </h2>
            <div className="space-y-2">
              {filterItems.map((filter, index) => {
                const Icon = filter.icon;
                const isActive = selectedFilters[filter.key];

                return (
                  <button
                    key={filter.key}
                    onClick={() => handleFilterChange(filter.key)}
                    className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg transition-all duration-200 animate-slide-in"
                    style={{
                      animationDelay: `${index * 50}ms`,
                      background: isActive ? 'var(--color-accent-muted)' : 'transparent',
                      border: 'none',
                      cursor: 'pointer',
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
                  >
                    <span
                      className="flex items-center justify-center w-8 h-8 rounded-md transition-all duration-200"
                      style={{
                        background: isActive ? 'var(--color-accent)' : 'var(--color-surface)',
                        color: isActive ? 'white' : 'var(--color-text-tertiary)',
                      }}
                    >
                      <Icon size={14} />
                    </span>
                    <span
                      className="text-sm font-medium"
                      style={{
                        color: isActive ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                      }}
                    >
                      {filter.label}
                    </span>
                    <span
                      className="ml-auto w-4 h-4 rounded flex items-center justify-center transition-all duration-200"
                      style={{
                        background: isActive ? 'var(--color-accent)' : 'var(--color-surface)',
                        border: isActive ? 'none' : '1px solid var(--color-border)',
                      }}
                    >
                      {isActive && (
                        <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                          <path
                            d="M1 4L3.5 6.5L9 1"
                            stroke="white"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Stats Card */}
          <div
            className="p-4 rounded-xl animate-fade-in"
            style={{
              background: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
            }}
          >
            <div className="flex items-center gap-3 mb-3">
              <div
                className="flex items-center justify-center w-8 h-8 rounded-lg"
                style={{ background: 'var(--color-bg-tertiary)' }}
              >
                <FaDatabase size={14} style={{ color: 'var(--color-text-muted)' }} />
              </div>
              <span
                className="text-sm font-medium"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                Total Models
              </span>
            </div>
            <p
              className="text-2xl font-semibold"
              style={{ color: 'var(--color-text-primary)' }}
            >
              {models.length}
            </p>
          </div>
        </aside>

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
                <FaSearch className="text-white" size={18} />
              </div>
              <div>
                <h1
                  className="text-2xl font-semibold tracking-tight"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  Search Models
                </h1>
                <p
                  className="text-sm"
                  style={{ color: 'var(--color-text-tertiary)' }}
                >
                  Find and explore your dbt models
                </p>
              </div>
            </div>
          </div>

          {/* Search Bar */}
          <div className="relative mb-6 animate-slide-up">
            <div
              className="absolute left-4 top-1/2 transform -translate-y-1/2"
              style={{ color: 'var(--color-text-muted)' }}
            >
              <FaSearch size={16} />
            </div>
            <input
              type="text"
              className="w-full pl-12 pr-4 py-3.5 rounded-xl transition-all duration-200"
              style={{
                background: 'var(--color-bg-secondary)',
                border: '1px solid var(--color-border)',
                color: 'var(--color-text-primary)',
                fontSize: '0.9375rem',
              }}
              placeholder="Search by model name, column, or tag..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onFocus={(e) => {
                e.target.style.borderColor = 'var(--color-accent)';
                e.target.style.boxShadow = '0 0 0 3px var(--color-accent-muted)';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = 'var(--color-border)';
                e.target.style.boxShadow = 'none';
              }}
            />
          </div>

          {/* Results */}
          <div className="space-y-3">
            {isLoading ? (
              // Skeleton loading
              [...Array(3)].map((_, i) => (
                <div
                  key={i}
                  className="p-5 rounded-xl animate-pulse"
                  style={{
                    background: 'var(--color-bg-secondary)',
                    border: '1px solid var(--color-border)',
                  }}
                >
                  <div
                    className="h-5 w-48 rounded mb-3 skeleton"
                  />
                  <div
                    className="h-4 w-32 rounded skeleton"
                  />
                </div>
              ))
            ) : filteredModels.length > 0 ? (
              filteredModels.map((model, index) => {
                let matchingColumns = [];
                if (selectedFilters.column) {
                  matchingColumns = Object.values(model.columns || {}).filter((col) =>
                    col.name?.toLowerCase().includes(searchTerm.toLowerCase())
                  );
                }

                return (
                  <div
                    key={model.name}
                    onClick={() => handleSelectModel(model.name)}
                    className="group p-5 rounded-xl cursor-pointer transition-all duration-200 animate-slide-up"
                    style={{
                      animationDelay: `${index * 50}ms`,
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
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div
                          className="flex items-center justify-center w-10 h-10 rounded-lg"
                          style={{ background: 'var(--color-surface)' }}
                        >
                          <FaTable
                            size={16}
                            style={{ color: 'var(--color-text-tertiary)' }}
                          />
                        </div>
                        <div>
                          <h3
                            className="text-base font-medium mb-1"
                            style={{ color: 'var(--color-text-primary)' }}
                          >
                            {model.name}
                          </h3>
                          {matchingColumns.length > 0 && (
                            <p
                              className="text-sm flex items-center gap-1.5"
                              style={{ color: 'var(--color-text-tertiary)' }}
                            >
                              <FaColumns size={12} />
                              <span>
                                Matching columns:{" "}
                                {matchingColumns.map((col, i) => (
                                  <span
                                    key={col.name}
                                    style={{ color: 'var(--color-accent)' }}
                                  >
                                    {col.name}
                                    {i < matchingColumns.length - 1 && ", "}
                                  </span>
                                ))}
                              </span>
                            </p>
                          )}
                          {model.config?.materialized && (
                            <span
                              className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium mt-2"
                              style={{
                                background: model.config.materialized === 'table'
                                  ? 'rgba(245, 158, 11, 0.15)'
                                  : model.config.materialized === 'view'
                                  ? 'rgba(34, 197, 94, 0.15)'
                                  : 'var(--color-surface)',
                                color: model.config.materialized === 'table'
                                  ? 'var(--color-warning)'
                                  : model.config.materialized === 'view'
                                  ? 'var(--color-success)'
                                  : 'var(--color-text-tertiary)',
                              }}
                            >
                              {model.config.materialized}
                            </span>
                          )}
                        </div>
                      </div>
                      <div
                        className="flex items-center justify-center w-8 h-8 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                        style={{ background: 'var(--color-surface)' }}
                      >
                        <FaChevronRight
                          size={12}
                          style={{ color: 'var(--color-text-muted)' }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            ) : searchTerm ? (
              <div
                className="flex flex-col items-center justify-center py-16 animate-fade-in"
              >
                <div
                  className="flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
                  style={{
                    background: 'var(--color-surface)',
                    color: 'var(--color-text-muted)',
                  }}
                >
                  <FaSearch size={28} />
                </div>
                <p
                  className="text-lg font-medium mb-1"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  No models found
                </p>
                <p
                  className="text-sm"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  Try adjusting your search or filters
                </p>
              </div>
            ) : (
              <div
                className="flex flex-col items-center justify-center py-16 animate-fade-in"
              >
                <div
                  className="flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
                  style={{
                    background: 'var(--color-surface)',
                    color: 'var(--color-text-muted)',
                  }}
                >
                  <FaSearch size={28} />
                </div>
                <p
                  className="text-lg font-medium mb-1"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  Start searching
                </p>
                <p
                  className="text-sm"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  Type to search across {models.length} models
                </p>
              </div>
            )}
          </div>
        </main>
      </div>
    </Layout>
  );
};

export default ModelSearchPage;
