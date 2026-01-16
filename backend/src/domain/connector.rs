//! Connector trait definitions for pluggable data sources
//!
//! These traits define the interface that all connectors must implement.

use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

use super::asset::{DataAsset, Platform};
use super::lineage::{LineageEdge, LineageGraph};
use crate::error::CatalogError;

/// Configuration for a connector
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConnectorConfig {
    /// Unique identifier for this connector instance
    pub id: String,

    /// Human-readable name
    pub name: String,

    /// Platform this connector interfaces with
    pub platform: Platform,

    /// Whether this connector is enabled
    #[serde(default = "default_true")]
    pub enabled: bool,

    /// Connection parameters (platform-specific)
    #[serde(default)]
    pub connection: HashMap<String, serde_json::Value>,

    /// Filter/scope options
    #[serde(default)]
    pub filters: ConnectorFilters,

    /// Sync schedule (cron expression)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sync_schedule: Option<String>,
}

fn default_true() -> bool {
    true
}

/// Filters to scope what a connector syncs
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct ConnectorFilters {
    /// Include only these databases
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub databases: Vec<String>,

    /// Include only these schemas
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub schemas: Vec<String>,

    /// Include patterns (glob-style)
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub include_patterns: Vec<String>,

    /// Exclude patterns (glob-style)
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub exclude_patterns: Vec<String>,

    /// Only include assets with these tags
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub tags: Vec<String>,
}

/// Result of a sync operation
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SyncResult {
    /// Number of assets discovered
    pub assets_discovered: usize,

    /// Number of assets created
    pub assets_created: usize,

    /// Number of assets updated
    pub assets_updated: usize,

    /// Number of lineage edges discovered
    pub edges_discovered: usize,

    /// Errors encountered (non-fatal)
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub warnings: Vec<String>,

    /// Duration of sync in milliseconds
    pub duration_ms: u64,
}

/// Health status of a connector
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConnectorHealth {
    /// Whether the connector can connect
    pub is_healthy: bool,

    /// Status message
    pub message: String,

    /// Last successful sync
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_sync: Option<chrono::DateTime<chrono::Utc>>,

    /// Latency in ms (if tested)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub latency_ms: Option<u64>,
}

/// The core trait that all connectors must implement
#[async_trait]
pub trait Connector: Send + Sync {
    /// Get the platform this connector supports
    fn platform(&self) -> Platform;

    /// Get the connector's configuration
    fn config(&self) -> &ConnectorConfig;

    /// Test connectivity to the source
    async fn health_check(&self) -> Result<ConnectorHealth, CatalogError>;

    /// Discover all assets from the source
    async fn discover_assets(&self) -> Result<Vec<DataAsset>, CatalogError>;

    /// Discover lineage relationships
    async fn discover_lineage(&self) -> Result<Vec<LineageEdge>, CatalogError>;

    /// Get details for a specific asset
    async fn get_asset(&self, asset_id: &str) -> Result<Option<DataAsset>, CatalogError>;

    /// Full sync operation
    async fn sync(&self) -> Result<SyncResult, CatalogError> {
        let start = std::time::Instant::now();

        let assets = self.discover_assets().await?;
        let edges = self.discover_lineage().await?;

        Ok(SyncResult {
            assets_discovered: assets.len(),
            assets_created: assets.len(), // Simplified for now
            assets_updated: 0,
            edges_discovered: edges.len(),
            warnings: Vec::new(),
            duration_ms: start.elapsed().as_millis() as u64,
        })
    }
}

/// Trait for connectors that support real-time/streaming updates
#[async_trait]
pub trait StreamingConnector: Connector {
    /// Subscribe to changes from the source
    async fn subscribe(&self) -> Result<(), CatalogError>;

    /// Unsubscribe from changes
    async fn unsubscribe(&self) -> Result<(), CatalogError>;
}

/// Trait for connectors that support writing back to the source
#[async_trait]
pub trait WritableConnector: Connector {
    /// Update asset metadata in the source platform
    async fn update_asset_metadata(
        &self,
        asset_id: &str,
        updates: HashMap<String, serde_json::Value>,
    ) -> Result<(), CatalogError>;

    /// Add tags to an asset
    async fn add_tags(&self, asset_id: &str, tags: Vec<String>) -> Result<(), CatalogError>;
}

/// Capability flags for connectors
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConnectorCapabilities {
    /// Can discover assets
    pub can_discover_assets: bool,

    /// Can discover lineage
    pub can_discover_lineage: bool,

    /// Supports column-level lineage
    pub supports_column_lineage: bool,

    /// Supports real-time updates
    pub supports_streaming: bool,

    /// Can write back to source
    pub supports_write: bool,

    /// Can extract SQL/code
    pub can_extract_code: bool,

    /// Can extract schema
    pub can_extract_schema: bool,
}

impl Default for ConnectorCapabilities {
    fn default() -> Self {
        Self {
            can_discover_assets: true,
            can_discover_lineage: false,
            supports_column_lineage: false,
            supports_streaming: false,
            supports_write: false,
            can_extract_code: false,
            can_extract_schema: true,
        }
    }
}

/// Factory function type for creating connectors
pub type ConnectorFactory = fn(ConnectorConfig) -> Result<Box<dyn Connector>, CatalogError>;

/// Registry of available connector types
#[derive(Default)]
pub struct ConnectorRegistry {
    factories: HashMap<Platform, ConnectorFactory>,
}

impl ConnectorRegistry {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn register(&mut self, platform: Platform, factory: ConnectorFactory) {
        self.factories.insert(platform, factory);
    }

    pub fn create(
        &self,
        config: ConnectorConfig,
    ) -> Result<Box<dyn Connector>, CatalogError> {
        let factory = self
            .factories
            .get(&config.platform)
            .ok_or_else(|| CatalogError::UnsupportedPlatform(format!("{:?}", config.platform)))?;

        factory(config)
    }

    pub fn supported_platforms(&self) -> Vec<&Platform> {
        self.factories.keys().collect()
    }
}
