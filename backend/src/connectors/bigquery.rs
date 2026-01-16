//! BigQuery Connector
//!
//! Extracts schema metadata and lineage from Google BigQuery.
//! Uses BigQuery INFORMATION_SCHEMA and JOBS metadata for lineage.

use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

use crate::domain::{
    AssetLayer, AssetType, Column, Connector, ConnectorCapabilities, ConnectorConfig,
    ConnectorHealth, DataAsset, LineageConfidence, LineageEdge, LineageType, Platform,
    SyncResult,
};
use crate::error::{CatalogError, Result};

/// BigQuery connector implementation
pub struct BigQueryConnector {
    config: ConnectorConfig,
    project_id: String,
    location: String,
}

impl BigQueryConnector {
    pub fn new(config: ConnectorConfig) -> Result<Self> {
        let project_id = config.connection.get("project_id")
            .and_then(|v| v.as_str())
            .ok_or_else(|| CatalogError::ConfigurationError("project_id is required".to_string()))?
            .to_string();

        let location = config.connection.get("location")
            .and_then(|v| v.as_str())
            .unwrap_or("US")
            .to_string();

        Ok(Self {
            config,
            project_id,
            location,
        })
    }

    /// Query to discover tables and views
    fn get_tables_query(&self, dataset: &str) -> String {
        format!(r#"
            SELECT
                t.table_catalog as project,
                t.table_schema as dataset,
                t.table_name,
                t.table_type,
                t.creation_time,
                t.is_insertable_into,
                opt.option_value as description
            FROM `{}`.`{}`.INFORMATION_SCHEMA.TABLES t
            LEFT JOIN `{}`.`{}`.INFORMATION_SCHEMA.TABLE_OPTIONS opt
                ON t.table_catalog = opt.table_catalog
                AND t.table_schema = opt.table_schema
                AND t.table_name = opt.table_name
                AND opt.option_name = 'description'
            ORDER BY t.table_schema, t.table_name
        "#, self.project_id, dataset, self.project_id, dataset)
    }

    /// Query to get column metadata
    fn get_columns_query(&self, dataset: &str, table: &str) -> String {
        format!(r#"
            SELECT
                column_name,
                data_type,
                is_nullable,
                ordinal_position,
                field_path,
                description
            FROM `{}`.`{}`.INFORMATION_SCHEMA.COLUMN_FIELD_PATHS
            WHERE table_name = '{}'
            ORDER BY ordinal_position
        "#, self.project_id, dataset, table)
    }

    /// Query to get lineage from JOBS_BY_PROJECT
    fn get_lineage_query(&self) -> String {
        format!(r#"
            SELECT
                job_id,
                creation_time,
                destination_table.project_id as dest_project,
                destination_table.dataset_id as dest_dataset,
                destination_table.table_id as dest_table,
                referenced_tables
            FROM `{}`.`region-{}`.INFORMATION_SCHEMA.JOBS_BY_PROJECT
            WHERE creation_time > TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 30 DAY)
            AND job_type = 'QUERY'
            AND state = 'DONE'
            AND destination_table IS NOT NULL
            AND ARRAY_LENGTH(referenced_tables) > 0
            ORDER BY creation_time DESC
            LIMIT 10000
        "#, self.project_id, self.location)
    }

    pub fn capabilities() -> ConnectorCapabilities {
        ConnectorCapabilities {
            can_discover_assets: true,
            can_discover_lineage: true, // Via JOBS metadata
            supports_column_lineage: false, // Would need SQL parsing
            supports_streaming: false,
            supports_write: true, // Can update descriptions
            can_extract_code: true, // Can get view SQL
            can_extract_schema: true,
        }
    }

    /// Execute BigQuery query (simulated - real implementation uses google-cloud-bigquery)
    async fn execute_query(&self, _query: &str) -> Result<Vec<HashMap<String, serde_json::Value>>> {
        // In real implementation, use google-cloud-bigquery crate or REST API
        Ok(Vec::new())
    }

    /// List all datasets in the project
    async fn list_datasets(&self) -> Result<Vec<String>> {
        // Real implementation would use BigQuery API
        Ok(Vec::new())
    }
}

#[async_trait]
impl Connector for BigQueryConnector {
    fn platform(&self) -> Platform {
        Platform::BigQuery
    }

    fn config(&self) -> &ConnectorConfig {
        &self.config
    }

    async fn health_check(&self) -> Result<ConnectorHealth> {
        Ok(ConnectorHealth {
            is_healthy: true,
            message: format!("Configured for project: {}", self.project_id),
            last_sync: None,
            latency_ms: None,
        })
    }

    async fn discover_assets(&self) -> Result<Vec<DataAsset>> {
        let mut assets = Vec::new();

        // Structure demonstration - real implementation queries BigQuery
        /*
        let datasets = self.list_datasets().await?;

        for dataset in datasets {
            // Apply dataset filter
            if !self.config.filters.schemas.is_empty()
                && !self.config.filters.schemas.contains(&dataset) {
                continue;
            }

            let tables = self.execute_query(&self.get_tables_query(&dataset)).await?;

            for row in tables {
                let project = row.get("project").and_then(|v| v.as_str());
                let ds = row.get("dataset").and_then(|v| v.as_str());
                let name = row.get("table_name").and_then(|v| v.as_str()).unwrap_or("");
                let table_type = row.get("table_type").and_then(|v| v.as_str());
                let description = row.get("description").and_then(|v| v.as_str());

                let asset_type = match table_type {
                    Some("VIEW") => AssetType::View,
                    Some("MATERIALIZED VIEW") => AssetType::MaterializedView,
                    Some("EXTERNAL") => AssetType::Table,
                    _ => AssetType::Table,
                };

                let mut asset = DataAsset::new(
                    name,
                    AssetLayer::Source,
                    asset_type,
                    Platform::BigQuery,
                );

                asset.catalog = project.map(String::from);
                asset.database = ds.map(String::from);
                asset.schema = ds.map(String::from); // BQ uses dataset as schema
                asset.description = description.map(String::from);

                // Get columns
                if let Some(ds_name) = ds {
                    let columns_result = self.execute_query(
                        &self.get_columns_query(ds_name, name)
                    ).await?;

                    for col_row in columns_result {
                        let column = Column {
                            name: col_row.get("column_name")
                                .and_then(|v| v.as_str())
                                .unwrap_or("")
                                .to_string(),
                            data_type: col_row.get("data_type")
                                .and_then(|v| v.as_str())
                                .map(String::from),
                            description: col_row.get("description")
                                .and_then(|v| v.as_str())
                                .map(String::from),
                            nullable: col_row.get("is_nullable")
                                .and_then(|v| v.as_str()) == Some("YES"),
                            is_primary_key: false,
                            foreign_key: None,
                            meta: HashMap::new(),
                        };
                        asset.columns.push(column);
                    }
                }

                let qualified = format!(
                    "{}.{}.{}",
                    project.unwrap_or(""),
                    ds.unwrap_or(""),
                    name
                );
                asset.id = DataAsset::generate_stable_id(&Platform::BigQuery, &qualified);
                asset.build_qualified_name();
                assets.push(asset);
            }
        }
        */

        Ok(assets)
    }

    async fn discover_lineage(&self) -> Result<Vec<LineageEdge>> {
        let mut edges = Vec::new();

        // Real implementation queries JOBS_BY_PROJECT
        /*
        let lineage_rows = self.execute_query(&self.get_lineage_query()).await?;

        for row in lineage_rows {
            let dest_project = row.get("dest_project").and_then(|v| v.as_str()).unwrap_or("");
            let dest_dataset = row.get("dest_dataset").and_then(|v| v.as_str()).unwrap_or("");
            let dest_table = row.get("dest_table").and_then(|v| v.as_str()).unwrap_or("");

            let target_qualified = format!("{}.{}.{}", dest_project, dest_dataset, dest_table);
            let target_id = DataAsset::generate_stable_id(&Platform::BigQuery, &target_qualified);

            if let Some(refs) = row.get("referenced_tables").and_then(|v| v.as_array()) {
                for ref_table in refs {
                    if let Some(ref_obj) = ref_table.as_object() {
                        let src_project = ref_obj.get("project_id").and_then(|v| v.as_str()).unwrap_or("");
                        let src_dataset = ref_obj.get("dataset_id").and_then(|v| v.as_str()).unwrap_or("");
                        let src_table = ref_obj.get("table_id").and_then(|v| v.as_str()).unwrap_or("");

                        let source_qualified = format!("{}.{}.{}", src_project, src_dataset, src_table);
                        let source_id = DataAsset::generate_stable_id(&Platform::BigQuery, &source_qualified);

                        let mut edge = LineageEdge::new(
                            source_id,
                            target_id.clone(),
                            LineageType::DataFlow,
                            Platform::BigQuery,
                        );
                        edge.confidence = LineageConfidence::Inferred;
                        edges.push(edge);
                    }
                }
            }
        }
        */

        Ok(edges)
    }

    async fn get_asset(&self, asset_id: &str) -> Result<Option<DataAsset>> {
        let assets = self.discover_assets().await?;
        Ok(assets.into_iter().find(|a| a.id == asset_id))
    }
}
