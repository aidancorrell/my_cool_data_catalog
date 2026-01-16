//! dbt Connector
//!
//! Extracts models, lineage, and metadata from dbt projects.
//! Supports reading from manifest.json and catalog.json.

use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::PathBuf;
use std::process::Command;

use crate::domain::{
    AssetLayer, AssetType, Column, Connector, ConnectorCapabilities, ConnectorConfig,
    ConnectorHealth, DataAsset, LineageConfidence, LineageEdge, LineageType, Materialization,
    Platform, SyncResult,
};
use crate::error::{CatalogError, Result};

/// dbt connector implementation
pub struct DbtConnector {
    config: ConnectorConfig,
    project_dir: PathBuf,
    manifest_path: PathBuf,
    catalog_path: PathBuf,
}

impl DbtConnector {
    pub fn new(config: ConnectorConfig) -> Result<Self> {
        let project_dir = config
            .connection
            .get("project_dir")
            .and_then(|v| v.as_str())
            .map(PathBuf::from)
            .unwrap_or_else(|| PathBuf::from("/backend/dbt_project"));

        let target_dir = config
            .connection
            .get("target_dir")
            .and_then(|v| v.as_str())
            .map(PathBuf::from)
            .unwrap_or_else(|| project_dir.join("target"));

        let manifest_path = config
            .connection
            .get("manifest_path")
            .and_then(|v| v.as_str())
            .map(PathBuf::from)
            .unwrap_or_else(|| target_dir.join("manifest.json"));

        let catalog_path = config
            .connection
            .get("catalog_path")
            .and_then(|v| v.as_str())
            .map(PathBuf::from)
            .unwrap_or_else(|| target_dir.join("catalog.json"));

        Ok(Self {
            config,
            project_dir,
            manifest_path,
            catalog_path,
        })
    }

    /// Parse the dbt manifest.json
    fn parse_manifest(&self) -> Result<DbtManifest> {
        // Try enriched manifest first (from cache)
        let enriched_path = PathBuf::from("/backend/cache/enriched_manifest.json");
        let path = if enriched_path.exists() {
            &enriched_path
        } else {
            &self.manifest_path
        };

        let content = std::fs::read_to_string(path)
            .map_err(|e| CatalogError::IoError(e))?;

        serde_json::from_str(&content).map_err(|e| CatalogError::JsonError(e))
    }

    /// Parse the dbt catalog.json (if available)
    fn parse_catalog(&self) -> Result<Option<DbtCatalog>> {
        if !self.catalog_path.exists() {
            return Ok(None);
        }

        let content = std::fs::read_to_string(&self.catalog_path)?;
        let catalog: DbtCatalog = serde_json::from_str(&content)?;
        Ok(Some(catalog))
    }

    /// Convert a dbt node to a DataAsset
    fn node_to_asset(&self, node: &DbtNode, catalog_columns: Option<&HashMap<String, DbtCatalogColumn>>) -> DataAsset {
        let materialization = node.config.as_ref()
            .and_then(|c| c.materialized.as_ref())
            .map(|m| match m.as_str() {
                "table" => Materialization::Table,
                "view" => Materialization::View,
                "incremental" => Materialization::Incremental,
                "ephemeral" => Materialization::Ephemeral,
                other => Materialization::Other(other.to_string()),
            });

        let asset_type = match node.resource_type.as_str() {
            "model" => AssetType::Model,
            "seed" => AssetType::Seed,
            "snapshot" => AssetType::Snapshot,
            "test" => AssetType::Test,
            "source" => AssetType::Table,
            _ => AssetType::Model,
        };

        let layer = match node.resource_type.as_str() {
            "source" => AssetLayer::Source,
            _ => AssetLayer::Transformation,
        };

        // Build columns from node columns or catalog columns
        let columns: Vec<Column> = if let Some(node_columns) = &node.columns {
            node_columns.values().map(|col| {
                let catalog_col = catalog_columns
                    .and_then(|cc| cc.get(&col.name.to_lowercase()));

                Column {
                    name: col.name.clone(),
                    data_type: catalog_col
                        .and_then(|c| c.data_type.clone())
                        .or_else(|| col.data_type.clone()),
                    description: col.description.clone(),
                    nullable: true,
                    is_primary_key: false,
                    foreign_key: None,
                    meta: col.meta.clone().unwrap_or_default(),
                }
            }).collect()
        } else {
            Vec::new()
        };

        let mut asset = DataAsset::new(
            node.name.clone(),
            layer,
            asset_type,
            Platform::Dbt,
        );

        asset.id = DataAsset::generate_stable_id(&Platform::Dbt, &node.unique_id);
        asset.source_id = Some(node.unique_id.clone());
        asset.description = node.description.clone();
        asset.database = node.database.clone();
        asset.schema = node.schema.clone();
        asset.materialization = materialization;
        asset.raw_code = node.raw_code.clone().or_else(|| node.raw_sql.clone());
        asset.compiled_code = node.compiled_code.clone().or_else(|| node.compiled_sql.clone());
        asset.columns = columns;
        asset.tags = node.tags.clone().unwrap_or_default();
        asset.file_path = node.original_file_path.clone();

        // Extract primary keys from meta if available
        if let Some(config) = &node.config {
            if let Some(meta) = &config.meta {
                if let Some(pks) = meta.get("primary_keys") {
                    if let Some(pk_array) = pks.as_array() {
                        asset.primary_keys = pk_array
                            .iter()
                            .filter_map(|v| v.as_str().map(String::from))
                            .collect();
                    }
                }
            }
        }

        asset.build_qualified_name();
        asset
    }

    /// Extract lineage from depends_on
    fn extract_lineage(&self, node: &DbtNode) -> Vec<LineageEdge> {
        let target_id = DataAsset::generate_stable_id(&Platform::Dbt, &node.unique_id);

        let mut edges = Vec::new();

        if let Some(depends_on) = &node.depends_on {
            if let Some(nodes) = &depends_on.nodes {
                for dep in nodes {
                    let source_id = DataAsset::generate_stable_id(&Platform::Dbt, dep);

                    let mut edge = LineageEdge::new(
                        source_id,
                        target_id.clone(),
                        LineageType::DataFlow,
                        Platform::Dbt,
                    );
                    edge.confidence = LineageConfidence::Declared;
                    edges.push(edge);
                }
            }
        }

        edges
    }

    /// Run a dbt command
    fn run_dbt_command(&self, args: &[&str]) -> Result<String> {
        let output = Command::new("dbt")
            .args(args)
            .current_dir(&self.project_dir)
            .output()
            .map_err(|e| CatalogError::CommandError(e.to_string()))?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            return Err(CatalogError::CommandError(format!(
                "dbt command failed: {}",
                stderr
            )));
        }

        Ok(String::from_utf8_lossy(&output.stdout).to_string())
    }

    pub fn capabilities() -> ConnectorCapabilities {
        ConnectorCapabilities {
            can_discover_assets: true,
            can_discover_lineage: true,
            supports_column_lineage: false, // Could be enhanced with SQL parsing
            supports_streaming: false,
            supports_write: false,
            can_extract_code: true,
            can_extract_schema: true,
        }
    }
}

#[async_trait]
impl Connector for DbtConnector {
    fn platform(&self) -> Platform {
        Platform::Dbt
    }

    fn config(&self) -> &ConnectorConfig {
        &self.config
    }

    async fn health_check(&self) -> Result<ConnectorHealth> {
        // Check if manifest exists
        let exists = self.manifest_path.exists() ||
            PathBuf::from("/backend/cache/enriched_manifest.json").exists();

        if exists {
            Ok(ConnectorHealth {
                is_healthy: true,
                message: "Manifest file accessible".to_string(),
                last_sync: None,
                latency_ms: None,
            })
        } else {
            Ok(ConnectorHealth {
                is_healthy: false,
                message: format!("Manifest not found at {:?}", self.manifest_path),
                last_sync: None,
                latency_ms: None,
            })
        }
    }

    async fn discover_assets(&self) -> Result<Vec<DataAsset>> {
        let manifest = self.parse_manifest()?;
        let catalog = self.parse_catalog()?;

        let mut assets = Vec::new();

        for (unique_id, node) in &manifest.nodes {
            // Apply filters
            if !self.config.filters.schemas.is_empty() {
                if let Some(schema) = &node.schema {
                    if !self.config.filters.schemas.contains(schema) {
                        continue;
                    }
                }
            }

            // Get catalog columns if available
            let catalog_columns = catalog.as_ref().and_then(|c| {
                c.nodes.get(unique_id).map(|n| &n.columns)
            });

            let asset = self.node_to_asset(node, catalog_columns);
            assets.push(asset);
        }

        // Also process sources if present
        if let Some(sources) = &manifest.sources {
            for (_unique_id, source) in sources {
                let asset = self.node_to_asset(source, None);
                assets.push(asset);
            }
        }

        Ok(assets)
    }

    async fn discover_lineage(&self) -> Result<Vec<LineageEdge>> {
        let manifest = self.parse_manifest()?;
        let mut edges = Vec::new();

        for (_unique_id, node) in &manifest.nodes {
            edges.extend(self.extract_lineage(node));
        }

        Ok(edges)
    }

    async fn get_asset(&self, asset_id: &str) -> Result<Option<DataAsset>> {
        let assets = self.discover_assets().await?;
        Ok(assets.into_iter().find(|a| a.id == asset_id || a.source_id.as_deref() == Some(asset_id)))
    }

    async fn sync(&self) -> Result<SyncResult> {
        let start = std::time::Instant::now();
        let mut warnings = Vec::new();

        // Optionally regenerate manifest
        if self.config.connection.get("auto_generate").and_then(|v| v.as_bool()).unwrap_or(false) {
            if let Err(e) = self.run_dbt_command(&["docs", "generate"]) {
                warnings.push(format!("Failed to generate docs: {}", e));
            }
        }

        let assets = self.discover_assets().await?;
        let edges = self.discover_lineage().await?;

        Ok(SyncResult {
            assets_discovered: assets.len(),
            assets_created: assets.len(),
            assets_updated: 0,
            edges_discovered: edges.len(),
            warnings,
            duration_ms: start.elapsed().as_millis() as u64,
        })
    }
}

// ============================================================================
// dbt Manifest/Catalog Structures
// ============================================================================

#[derive(Debug, Deserialize)]
pub struct DbtManifest {
    pub nodes: HashMap<String, DbtNode>,
    #[serde(default)]
    pub sources: Option<HashMap<String, DbtNode>>,
    #[serde(default)]
    pub exposures: Option<HashMap<String, DbtExposure>>,
    pub metadata: Option<DbtMetadata>,
}

#[derive(Debug, Deserialize)]
pub struct DbtNode {
    pub unique_id: String,
    pub name: String,
    pub resource_type: String,
    #[serde(default)]
    pub database: Option<String>,
    #[serde(default)]
    pub schema: Option<String>,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub raw_code: Option<String>,
    #[serde(default)]
    pub raw_sql: Option<String>,
    #[serde(default)]
    pub compiled_code: Option<String>,
    #[serde(default)]
    pub compiled_sql: Option<String>,
    #[serde(default)]
    pub config: Option<DbtConfig>,
    #[serde(default)]
    pub depends_on: Option<DbtDependsOn>,
    #[serde(default)]
    pub columns: Option<HashMap<String, DbtColumn>>,
    #[serde(default)]
    pub tags: Option<Vec<String>>,
    #[serde(default)]
    pub original_file_path: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct DbtConfig {
    #[serde(default)]
    pub materialized: Option<String>,
    #[serde(default)]
    pub schema: Option<String>,
    #[serde(default)]
    pub tags: Option<Vec<String>>,
    #[serde(default)]
    pub meta: Option<HashMap<String, serde_json::Value>>,
}

#[derive(Debug, Deserialize)]
pub struct DbtDependsOn {
    #[serde(default)]
    pub nodes: Option<Vec<String>>,
    #[serde(default)]
    pub macros: Option<Vec<String>>,
}

#[derive(Debug, Deserialize)]
pub struct DbtColumn {
    pub name: String,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub data_type: Option<String>,
    #[serde(default)]
    pub meta: Option<HashMap<String, serde_json::Value>>,
}

#[derive(Debug, Deserialize)]
pub struct DbtExposure {
    pub unique_id: String,
    pub name: String,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub url: Option<String>,
    #[serde(rename = "type")]
    #[serde(default)]
    pub exposure_type: Option<String>,
    #[serde(default)]
    pub depends_on: Option<DbtDependsOn>,
    #[serde(default)]
    pub owner: Option<DbtOwner>,
}

#[derive(Debug, Deserialize)]
pub struct DbtOwner {
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub email: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct DbtMetadata {
    #[serde(default)]
    pub project_name: Option<String>,
    #[serde(default)]
    pub generated_at: Option<String>,
    #[serde(default)]
    pub dbt_version: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct DbtCatalog {
    pub nodes: HashMap<String, DbtCatalogNode>,
}

#[derive(Debug, Deserialize)]
pub struct DbtCatalogNode {
    pub columns: HashMap<String, DbtCatalogColumn>,
}

#[derive(Debug, Deserialize)]
pub struct DbtCatalogColumn {
    #[serde(default)]
    pub name: Option<String>,
    #[serde(rename = "type")]
    #[serde(default)]
    pub data_type: Option<String>,
    #[serde(default)]
    pub index: Option<i32>,
}
