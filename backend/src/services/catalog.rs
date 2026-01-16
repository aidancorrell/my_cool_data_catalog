//! Catalog Service
//!
//! Aggregates data assets from all configured connectors and provides
//! a unified interface for querying the catalog.

use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::RwLock;

use crate::connectors::create_connector_registry;
use crate::domain::{
    AssetLayer, AssetType, Connector, ConnectorConfig, ConnectorHealth, ConnectorRegistry,
    DataAsset, LineageEdge, Platform, SyncResult,
};
use crate::error::{CatalogError, Result};

/// The main catalog service that aggregates all connectors
pub struct CatalogService {
    /// Registry of connector factories
    registry: ConnectorRegistry,

    /// Active connector instances
    connectors: RwLock<HashMap<String, Arc<dyn Connector>>>,

    /// Cached assets (in-memory store)
    assets: RwLock<HashMap<String, DataAsset>>,

    /// Cached lineage edges
    edges: RwLock<Vec<LineageEdge>>,
}

impl CatalogService {
    pub fn new() -> Self {
        Self {
            registry: create_connector_registry(),
            connectors: RwLock::new(HashMap::new()),
            assets: RwLock::new(HashMap::new()),
            edges: RwLock::new(Vec::new()),
        }
    }

    /// Add a connector configuration
    pub async fn add_connector(&self, config: ConnectorConfig) -> Result<()> {
        let connector = self.registry.create(config.clone())?;
        let id = config.id.clone();

        let mut connectors = self.connectors.write().await;
        connectors.insert(id, Arc::from(connector));

        Ok(())
    }

    /// Remove a connector
    pub async fn remove_connector(&self, connector_id: &str) -> Result<()> {
        let mut connectors = self.connectors.write().await;
        connectors.remove(connector_id);
        Ok(())
    }

    /// Get health status of all connectors
    pub async fn health_check_all(&self) -> HashMap<String, ConnectorHealth> {
        let connectors = self.connectors.read().await;
        let mut results = HashMap::new();

        for (id, connector) in connectors.iter() {
            match connector.health_check().await {
                Ok(health) => {
                    results.insert(id.clone(), health);
                }
                Err(e) => {
                    results.insert(
                        id.clone(),
                        ConnectorHealth {
                            is_healthy: false,
                            message: e.to_string(),
                            last_sync: None,
                            latency_ms: None,
                        },
                    );
                }
            }
        }

        results
    }

    /// Sync all connectors and update the cache
    pub async fn sync_all(&self) -> HashMap<String, Result<SyncResult>> {
        let connectors = self.connectors.read().await;
        let mut results = HashMap::new();
        let mut all_assets = Vec::new();
        let mut all_edges = Vec::new();

        for (id, connector) in connectors.iter() {
            match connector.sync().await {
                Ok(result) => {
                    // Collect assets and edges
                    if let Ok(assets) = connector.discover_assets().await {
                        all_assets.extend(assets);
                    }
                    if let Ok(edges) = connector.discover_lineage().await {
                        all_edges.extend(edges);
                    }
                    results.insert(id.clone(), Ok(result));
                }
                Err(e) => {
                    results.insert(id.clone(), Err(e));
                }
            }
        }

        // Update caches
        {
            let mut assets_cache = self.assets.write().await;
            assets_cache.clear();
            for asset in all_assets {
                assets_cache.insert(asset.id.clone(), asset);
            }
        }

        {
            let mut edges_cache = self.edges.write().await;
            *edges_cache = all_edges;
        }

        results
    }

    /// Sync a specific connector
    pub async fn sync_connector(&self, connector_id: &str) -> Result<SyncResult> {
        let connectors = self.connectors.read().await;
        let connector = connectors
            .get(connector_id)
            .ok_or_else(|| CatalogError::NotFound(format!("Connector not found: {}", connector_id)))?;

        let result = connector.sync().await?;

        // Update cache with new assets
        if let Ok(assets) = connector.discover_assets().await {
            let mut assets_cache = self.assets.write().await;
            for asset in assets {
                assets_cache.insert(asset.id.clone(), asset);
            }
        }

        if let Ok(edges) = connector.discover_lineage().await {
            let mut edges_cache = self.edges.write().await;
            edges_cache.extend(edges);
        }

        Ok(result)
    }

    /// Get all assets
    pub async fn get_all_assets(&self) -> Vec<DataAsset> {
        let assets = self.assets.read().await;
        assets.values().cloned().collect()
    }

    /// Get assets filtered by layer
    pub async fn get_assets_by_layer(&self, layer: AssetLayer) -> Vec<DataAsset> {
        let assets = self.assets.read().await;
        assets
            .values()
            .filter(|a| a.layer == layer)
            .cloned()
            .collect()
    }

    /// Get assets filtered by platform
    pub async fn get_assets_by_platform(&self, platform: Platform) -> Vec<DataAsset> {
        let assets = self.assets.read().await;
        assets
            .values()
            .filter(|a| a.platform == platform)
            .cloned()
            .collect()
    }

    /// Get assets filtered by type
    pub async fn get_assets_by_type(&self, asset_type: AssetType) -> Vec<DataAsset> {
        let assets = self.assets.read().await;
        assets
            .values()
            .filter(|a| a.asset_type == asset_type)
            .cloned()
            .collect()
    }

    /// Get a specific asset by ID
    pub async fn get_asset(&self, asset_id: &str) -> Option<DataAsset> {
        let assets = self.assets.read().await;
        assets.get(asset_id).cloned()
    }

    /// Get asset by name (searches across all assets)
    pub async fn get_asset_by_name(&self, name: &str) -> Option<DataAsset> {
        let assets = self.assets.read().await;
        assets.values().find(|a| a.name == name).cloned()
    }

    /// Search assets by name pattern
    pub async fn search_assets(&self, query: &str, filters: SearchFilters) -> Vec<DataAsset> {
        let assets = self.assets.read().await;
        let query_lower = query.to_lowercase();

        assets
            .values()
            .filter(|asset| {
                // Text search
                let matches_query = query.is_empty()
                    || asset.name.to_lowercase().contains(&query_lower)
                    || asset
                        .description
                        .as_ref()
                        .map(|d| d.to_lowercase().contains(&query_lower))
                        .unwrap_or(false)
                    || asset.columns.iter().any(|c| c.name.to_lowercase().contains(&query_lower))
                    || asset.tags.iter().any(|t| t.to_lowercase().contains(&query_lower));

                if !matches_query {
                    return false;
                }

                // Apply filters
                if let Some(ref layers) = filters.layers {
                    if !layers.contains(&asset.layer) {
                        return false;
                    }
                }

                if let Some(ref platforms) = filters.platforms {
                    if !platforms.contains(&asset.platform) {
                        return false;
                    }
                }

                if let Some(ref types) = filters.asset_types {
                    if !types.contains(&asset.asset_type) {
                        return false;
                    }
                }

                if let Some(ref tags) = filters.tags {
                    if !tags.iter().any(|t| asset.tags.contains(t)) {
                        return false;
                    }
                }

                true
            })
            .cloned()
            .collect()
    }

    /// Get all lineage edges
    pub async fn get_all_edges(&self) -> Vec<LineageEdge> {
        let edges = self.edges.read().await;
        edges.clone()
    }

    /// Get catalog statistics
    pub async fn get_statistics(&self) -> CatalogStatistics {
        let assets = self.assets.read().await;
        let edges = self.edges.read().await;

        let mut by_layer: HashMap<AssetLayer, usize> = HashMap::new();
        let mut by_platform: HashMap<Platform, usize> = HashMap::new();
        let mut by_type: HashMap<AssetType, usize> = HashMap::new();

        for asset in assets.values() {
            *by_layer.entry(asset.layer.clone()).or_insert(0) += 1;
            *by_platform.entry(asset.platform.clone()).or_insert(0) += 1;
            *by_type.entry(asset.asset_type.clone()).or_insert(0) += 1;
        }

        CatalogStatistics {
            total_assets: assets.len(),
            total_edges: edges.len(),
            by_layer,
            by_platform,
            by_type,
        }
    }

    /// List supported platforms
    pub fn supported_platforms(&self) -> Vec<&Platform> {
        self.registry.supported_platforms()
    }
}

impl Default for CatalogService {
    fn default() -> Self {
        Self::new()
    }
}

/// Search filters for querying assets
#[derive(Debug, Default, Clone)]
pub struct SearchFilters {
    pub layers: Option<Vec<AssetLayer>>,
    pub platforms: Option<Vec<Platform>>,
    pub asset_types: Option<Vec<AssetType>>,
    pub tags: Option<Vec<String>>,
    pub databases: Option<Vec<String>>,
    pub schemas: Option<Vec<String>>,
}

/// Statistics about the catalog
#[derive(Debug, Clone, serde::Serialize)]
pub struct CatalogStatistics {
    pub total_assets: usize,
    pub total_edges: usize,
    pub by_layer: HashMap<AssetLayer, usize>,
    pub by_platform: HashMap<Platform, usize>,
    pub by_type: HashMap<AssetType, usize>,
}
