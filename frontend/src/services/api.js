// src/services/api.js
// API service layer for v2 endpoints

const API_BASE = 'http://127.0.0.1:3000';

// ============================================================================
// Legacy API (backwards compatible)
// ============================================================================

export const legacyApi = {
  async getModels() {
    const response = await fetch(`${API_BASE}/models`);
    return response.json();
  },

  async getModelDocs(modelName) {
    const response = await fetch(`${API_BASE}/model_docs/${modelName}`);
    return response.json();
  },

  async getManifest() {
    const response = await fetch(`${API_BASE}/manifest`);
    return response.json();
  },

  async getLineage(start, end) {
    const response = await fetch(`${API_BASE}/lineage/${start}/${end}`);
    return response.json();
  },
};

// ============================================================================
// V2 API (new multi-platform endpoints)
// ============================================================================

export const api = {
  // Health & Stats
  async getHealth() {
    const response = await fetch(`${API_BASE}/health`);
    return response.json();
  },

  async getStatistics() {
    const response = await fetch(`${API_BASE}/stats`);
    return response.json();
  },

  // Assets
  async getAssets(params = {}) {
    const searchParams = new URLSearchParams();
    if (params.q) searchParams.set('q', params.q);
    if (params.layer) searchParams.set('layer', params.layer);
    if (params.platform) searchParams.set('platform', params.platform);
    if (params.assetType) searchParams.set('asset_type', params.assetType);
    if (params.tags) searchParams.set('tags', params.tags);

    const url = `${API_BASE}/api/v2/assets?${searchParams.toString()}`;
    const response = await fetch(url);
    return response.json();
  },

  async getAsset(assetId) {
    const response = await fetch(`${API_BASE}/api/v2/assets/${encodeURIComponent(assetId)}`);
    if (!response.ok) {
      throw new Error(`Asset not found: ${assetId}`);
    }
    return response.json();
  },

  // Lineage
  async getFullLineage() {
    const response = await fetch(`${API_BASE}/api/v2/lineage`);
    return response.json();
  },

  async getAssetLineage(assetId, direction = 'both', depth = null) {
    const params = new URLSearchParams();
    params.set('direction', direction);
    if (depth) params.set('depth', depth.toString());

    const url = `${API_BASE}/api/v2/lineage/${encodeURIComponent(assetId)}?${params.toString()}`;
    const response = await fetch(url);
    return response.json();
  },

  // Connectors
  async addConnector(config) {
    const response = await fetch(`${API_BASE}/api/v2/connectors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config),
    });
    return response.json();
  },

  async syncConnector(connectorId) {
    const response = await fetch(`${API_BASE}/api/v2/connectors/${connectorId}/sync`, {
      method: 'POST',
    });
    return response.json();
  },

  async syncAll() {
    const response = await fetch(`${API_BASE}/api/v2/sync`, {
      method: 'POST',
    });
    return response.json();
  },

  async listPlatforms() {
    const response = await fetch(`${API_BASE}/api/v2/platforms`);
    return response.json();
  },
};

export default api;
