//! PostgreSQL Connector
//!
//! Extracts schema metadata and table information from PostgreSQL databases.
//! This is a source-layer connector for upstream data systems.

use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

use crate::domain::{
    AssetLayer, AssetType, Column, Connector, ConnectorCapabilities, ConnectorConfig,
    ConnectorHealth, DataAsset, LineageEdge, Platform, SyncResult,
};
use crate::error::{CatalogError, Result};

/// PostgreSQL connector implementation
pub struct PostgresConnector {
    config: ConnectorConfig,
    connection_string: String,
}

impl PostgresConnector {
    pub fn new(config: ConnectorConfig) -> Result<Self> {
        let connection_string = Self::build_connection_string(&config)?;

        Ok(Self {
            config,
            connection_string,
        })
    }

    fn build_connection_string(config: &ConnectorConfig) -> Result<String> {
        let host = config.connection.get("host")
            .and_then(|v| v.as_str())
            .unwrap_or("localhost");
        let port = config.connection.get("port")
            .and_then(|v| v.as_u64())
            .unwrap_or(5432);
        let database = config.connection.get("database")
            .and_then(|v| v.as_str())
            .unwrap_or("postgres");
        let user = config.connection.get("user")
            .and_then(|v| v.as_str())
            .unwrap_or("postgres");
        let password = config.connection.get("password")
            .and_then(|v| v.as_str())
            .unwrap_or("");

        Ok(format!(
            "postgres://{}:{}@{}:{}/{}",
            user, password, host, port, database
        ))
    }

    /// Query to extract table/view metadata
    fn get_tables_query(&self) -> String {
        let schema_filter = if !self.config.filters.schemas.is_empty() {
            let schemas: Vec<String> = self.config.filters.schemas
                .iter()
                .map(|s| format!("'{}'", s))
                .collect();
            format!("AND t.table_schema IN ({})", schemas.join(", "))
        } else {
            "AND t.table_schema NOT IN ('pg_catalog', 'information_schema')".to_string()
        };

        format!(r#"
            SELECT
                t.table_catalog as database,
                t.table_schema as schema,
                t.table_name as name,
                t.table_type,
                obj_description((t.table_schema || '.' || t.table_name)::regclass) as description
            FROM information_schema.tables t
            WHERE 1=1 {}
            ORDER BY t.table_schema, t.table_name
        "#, schema_filter)
    }

    /// Query to extract column metadata
    fn get_columns_query(&self, schema: &str, table: &str) -> String {
        format!(r#"
            SELECT
                c.column_name,
                c.data_type,
                c.is_nullable,
                c.column_default,
                col_description((c.table_schema || '.' || c.table_name)::regclass, c.ordinal_position) as description,
                CASE WHEN pk.column_name IS NOT NULL THEN true ELSE false END as is_primary_key
            FROM information_schema.columns c
            LEFT JOIN (
                SELECT ku.column_name
                FROM information_schema.table_constraints tc
                JOIN information_schema.key_column_usage ku
                    ON tc.constraint_name = ku.constraint_name
                WHERE tc.constraint_type = 'PRIMARY KEY'
                    AND tc.table_schema = '{}'
                    AND tc.table_name = '{}'
            ) pk ON c.column_name = pk.column_name
            WHERE c.table_schema = '{}' AND c.table_name = '{}'
            ORDER BY c.ordinal_position
        "#, schema, table, schema, table)
    }

    pub fn capabilities() -> ConnectorCapabilities {
        ConnectorCapabilities {
            can_discover_assets: true,
            can_discover_lineage: false, // Would need pg_stat_statements or similar
            supports_column_lineage: false,
            supports_streaming: false,
            supports_write: false,
            can_extract_code: false,
            can_extract_schema: true,
        }
    }

    /// Simulate database query (in real implementation, use tokio-postgres)
    async fn execute_query(&self, _query: &str) -> Result<Vec<HashMap<String, serde_json::Value>>> {
        // In a real implementation, this would use tokio-postgres or sqlx
        // For now, return empty to demonstrate the structure
        //
        // Example with tokio-postgres:
        // let (client, connection) = tokio_postgres::connect(&self.connection_string, NoTls).await?;
        // tokio::spawn(async move { connection.await });
        // let rows = client.query(query, &[]).await?;

        Ok(Vec::new())
    }
}

#[async_trait]
impl Connector for PostgresConnector {
    fn platform(&self) -> Platform {
        Platform::Postgres
    }

    fn config(&self) -> &ConnectorConfig {
        &self.config
    }

    async fn health_check(&self) -> Result<ConnectorHealth> {
        // In real implementation, try to connect and run SELECT 1
        let start = std::time::Instant::now();

        // Simulated check - would actually connect to database
        let is_healthy = !self.connection_string.is_empty();

        Ok(ConnectorHealth {
            is_healthy,
            message: if is_healthy {
                "Connection configuration valid".to_string()
            } else {
                "Invalid connection configuration".to_string()
            },
            last_sync: None,
            latency_ms: Some(start.elapsed().as_millis() as u64),
        })
    }

    async fn discover_assets(&self) -> Result<Vec<DataAsset>> {
        let mut assets = Vec::new();

        // In real implementation, execute queries against the database
        // For demonstration, show the structure:

        /*
        let tables = self.execute_query(&self.get_tables_query()).await?;

        for table_row in tables {
            let database = table_row.get("database").and_then(|v| v.as_str());
            let schema = table_row.get("schema").and_then(|v| v.as_str());
            let name = table_row.get("name").and_then(|v| v.as_str()).unwrap_or("");
            let table_type = table_row.get("table_type").and_then(|v| v.as_str());
            let description = table_row.get("description").and_then(|v| v.as_str());

            let asset_type = match table_type {
                Some("VIEW") => AssetType::View,
                Some("MATERIALIZED VIEW") => AssetType::MaterializedView,
                _ => AssetType::Table,
            };

            let mut asset = DataAsset::new(
                name.to_string(),
                AssetLayer::Source,
                asset_type,
                Platform::Postgres,
            );

            asset.database = database.map(String::from);
            asset.schema = schema.map(String::from);
            asset.description = description.map(String::from);

            // Get columns
            if let (Some(s), Some(n)) = (schema, Some(name)) {
                let columns_result = self.execute_query(&self.get_columns_query(s, n)).await?;
                for col_row in columns_result {
                    let column = Column {
                        name: col_row.get("column_name").and_then(|v| v.as_str()).unwrap_or("").to_string(),
                        data_type: col_row.get("data_type").and_then(|v| v.as_str()).map(String::from),
                        description: col_row.get("description").and_then(|v| v.as_str()).map(String::from),
                        nullable: col_row.get("is_nullable").and_then(|v| v.as_str()) == Some("YES"),
                        is_primary_key: col_row.get("is_primary_key").and_then(|v| v.as_bool()).unwrap_or(false),
                        foreign_key: None,
                        meta: HashMap::new(),
                    };
                    asset.columns.push(column);
                }
            }

            asset.id = DataAsset::generate_stable_id(
                &Platform::Postgres,
                &format!("{}.{}.{}",
                    database.unwrap_or(""),
                    schema.unwrap_or(""),
                    name
                )
            );
            asset.build_qualified_name();
            assets.push(asset);
        }
        */

        Ok(assets)
    }

    async fn discover_lineage(&self) -> Result<Vec<LineageEdge>> {
        // PostgreSQL doesn't natively provide lineage
        // Would need to analyze pg_stat_statements or use external tools
        Ok(Vec::new())
    }

    async fn get_asset(&self, asset_id: &str) -> Result<Option<DataAsset>> {
        let assets = self.discover_assets().await?;
        Ok(assets.into_iter().find(|a| a.id == asset_id))
    }
}
