//! Snowflake Connector
//!
//! Extracts schema metadata, table information, and access history from Snowflake.
//! Supports both schema discovery and lineage via ACCESS_HISTORY.

use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

use crate::domain::{
    AssetLayer, AssetType, Column, Connector, ConnectorCapabilities, ConnectorConfig,
    ConnectorHealth, DataAsset, LineageConfidence, LineageEdge, LineageType, Platform,
    SyncResult,
};
use crate::error::{CatalogError, Result};

/// Snowflake connector implementation
pub struct SnowflakeConnector {
    config: ConnectorConfig,
    account: String,
    warehouse: String,
    database: Option<String>,
    role: Option<String>,
}

impl SnowflakeConnector {
    pub fn new(config: ConnectorConfig) -> Result<Self> {
        let account = config.connection.get("account")
            .and_then(|v| v.as_str())
            .ok_or_else(|| CatalogError::ConfigurationError("account is required".to_string()))?
            .to_string();

        let warehouse = config.connection.get("warehouse")
            .and_then(|v| v.as_str())
            .unwrap_or("COMPUTE_WH")
            .to_string();

        let database = config.connection.get("database")
            .and_then(|v| v.as_str())
            .map(String::from);

        let role = config.connection.get("role")
            .and_then(|v| v.as_str())
            .map(String::from);

        Ok(Self {
            config,
            account,
            warehouse,
            database,
            role,
        })
    }

    /// Query to get all tables/views
    fn get_tables_query(&self) -> String {
        let db_filter = if !self.config.filters.databases.is_empty() {
            let dbs: Vec<String> = self.config.filters.databases
                .iter()
                .map(|s| format!("'{}'", s))
                .collect();
            format!("AND TABLE_CATALOG IN ({})", dbs.join(", "))
        } else if let Some(db) = &self.database {
            format!("AND TABLE_CATALOG = '{}'", db)
        } else {
            String::new()
        };

        let schema_filter = if !self.config.filters.schemas.is_empty() {
            let schemas: Vec<String> = self.config.filters.schemas
                .iter()
                .map(|s| format!("'{}'", s))
                .collect();
            format!("AND TABLE_SCHEMA IN ({})", schemas.join(", "))
        } else {
            "AND TABLE_SCHEMA NOT IN ('INFORMATION_SCHEMA')".to_string()
        };

        format!(r#"
            SELECT
                TABLE_CATALOG as database_name,
                TABLE_SCHEMA as schema_name,
                TABLE_NAME as table_name,
                TABLE_TYPE,
                ROW_COUNT,
                BYTES,
                CREATED,
                LAST_ALTERED,
                COMMENT
            FROM INFORMATION_SCHEMA.TABLES
            WHERE 1=1
            {} {}
            ORDER BY TABLE_CATALOG, TABLE_SCHEMA, TABLE_NAME
        "#, db_filter, schema_filter)
    }

    /// Query to get column metadata
    fn get_columns_query(&self, database: &str, schema: &str, table: &str) -> String {
        format!(r#"
            SELECT
                COLUMN_NAME,
                DATA_TYPE,
                IS_NULLABLE,
                COLUMN_DEFAULT,
                COMMENT,
                ORDINAL_POSITION
            FROM {}.INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = '{}' AND TABLE_NAME = '{}'
            ORDER BY ORDINAL_POSITION
        "#, database, schema, table)
    }

    /// Query to get lineage from ACCESS_HISTORY (Enterprise feature)
    fn get_lineage_query(&self) -> String {
        r#"
            SELECT DISTINCT
                src.value:objectName::string as source_object,
                dst.value:objectName::string as target_object,
                ah.QUERY_START_TIME
            FROM SNOWFLAKE.ACCOUNT_USAGE.ACCESS_HISTORY ah,
                LATERAL FLATTEN(input => ah.BASE_OBJECTS_ACCESSED) src,
                LATERAL FLATTEN(input => ah.OBJECTS_MODIFIED) dst
            WHERE ah.QUERY_START_TIME > DATEADD(day, -30, CURRENT_TIMESTAMP())
            AND src.value:objectName IS NOT NULL
            AND dst.value:objectName IS NOT NULL
            ORDER BY ah.QUERY_START_TIME DESC
            LIMIT 10000
        "#.to_string()
    }

    pub fn capabilities() -> ConnectorCapabilities {
        ConnectorCapabilities {
            can_discover_assets: true,
            can_discover_lineage: true, // Via ACCESS_HISTORY
            supports_column_lineage: true, // ACCESS_HISTORY has column-level
            supports_streaming: false,
            supports_write: true, // Can update comments
            can_extract_code: true, // Can get view definitions
            can_extract_schema: true,
        }
    }

    /// Simulated query execution (real implementation would use snowflake-connector)
    async fn execute_query(&self, _query: &str) -> Result<Vec<HashMap<String, serde_json::Value>>> {
        // In real implementation, use snowflake-connector-rust or HTTP API
        Ok(Vec::new())
    }
}

#[async_trait]
impl Connector for SnowflakeConnector {
    fn platform(&self) -> Platform {
        Platform::Snowflake
    }

    fn config(&self) -> &ConnectorConfig {
        &self.config
    }

    async fn health_check(&self) -> Result<ConnectorHealth> {
        // In real implementation, run SELECT 1
        Ok(ConnectorHealth {
            is_healthy: true,
            message: format!("Configured for account: {}", self.account),
            last_sync: None,
            latency_ms: None,
        })
    }

    async fn discover_assets(&self) -> Result<Vec<DataAsset>> {
        let mut assets = Vec::new();

        // Real implementation would query INFORMATION_SCHEMA
        // Structure demonstration:

        /*
        let tables = self.execute_query(&self.get_tables_query()).await?;

        for row in tables {
            let database = row.get("database_name").and_then(|v| v.as_str());
            let schema = row.get("schema_name").and_then(|v| v.as_str());
            let name = row.get("table_name").and_then(|v| v.as_str()).unwrap_or("");
            let table_type = row.get("TABLE_TYPE").and_then(|v| v.as_str());

            let asset_type = match table_type {
                Some("VIEW") => AssetType::View,
                Some("MATERIALIZED VIEW") => AssetType::MaterializedView,
                Some("EXTERNAL TABLE") => AssetType::Table,
                _ => AssetType::Table,
            };

            let mut asset = DataAsset::new(
                name,
                AssetLayer::Source,
                asset_type,
                Platform::Snowflake,
            );

            asset.database = database.map(String::from);
            asset.schema = schema.map(String::from);
            asset.description = row.get("COMMENT").and_then(|v| v.as_str()).map(String::from);

            // Quality info from Snowflake metadata
            asset.quality = Some(QualityInfo {
                last_refreshed: row.get("LAST_ALTERED")
                    .and_then(|v| v.as_str())
                    .and_then(|s| chrono::DateTime::parse_from_rfc3339(s).ok())
                    .map(|dt| dt.with_timezone(&chrono::Utc)),
                row_count: row.get("ROW_COUNT").and_then(|v| v.as_i64()),
                size_bytes: row.get("BYTES").and_then(|v| v.as_i64()),
                quality_score: None,
                test_results: Vec::new(),
            });

            asset.id = DataAsset::generate_stable_id(
                &Platform::Snowflake,
                &format!("{}.{}.{}", database.unwrap_or(""), schema.unwrap_or(""), name)
            );
            asset.build_qualified_name();
            assets.push(asset);
        }
        */

        Ok(assets)
    }

    async fn discover_lineage(&self) -> Result<Vec<LineageEdge>> {
        let mut edges = Vec::new();

        // Real implementation would query ACCESS_HISTORY
        /*
        let lineage_rows = self.execute_query(&self.get_lineage_query()).await?;

        for row in lineage_rows {
            let source = row.get("source_object").and_then(|v| v.as_str());
            let target = row.get("target_object").and_then(|v| v.as_str());

            if let (Some(src), Some(tgt)) = (source, target) {
                let source_id = DataAsset::generate_stable_id(&Platform::Snowflake, src);
                let target_id = DataAsset::generate_stable_id(&Platform::Snowflake, tgt);

                let mut edge = LineageEdge::new(
                    source_id,
                    target_id,
                    LineageType::DataFlow,
                    Platform::Snowflake,
                );
                edge.confidence = LineageConfidence::Inferred;
                edges.push(edge);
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
