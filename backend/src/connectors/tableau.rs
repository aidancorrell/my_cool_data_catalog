//! Tableau Connector
//!
//! Extracts workbooks, dashboards, and data source connections from Tableau Server/Cloud.
//! Uses the Tableau REST API and Metadata API for lineage.

use async_trait::async_trait;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

use crate::domain::{
    AssetLayer, AssetType, Connector, ConnectorCapabilities, ConnectorConfig, ConnectorHealth,
    DataAsset, LineageConfidence, LineageEdge, LineageType, Owner, Platform, SyncResult,
};
use crate::error::{CatalogError, Result};

/// Tableau connector implementation
pub struct TableauConnector {
    config: ConnectorConfig,
    server_url: String,
    site_id: String,
    api_version: String,
    client: Client,
    auth_token: Option<String>,
}

impl TableauConnector {
    pub fn new(config: ConnectorConfig) -> Result<Self> {
        let server_url = config.connection.get("server_url")
            .and_then(|v| v.as_str())
            .ok_or_else(|| CatalogError::ConfigurationError("server_url is required".to_string()))?
            .trim_end_matches('/')
            .to_string();

        let site_id = config.connection.get("site_id")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();

        let api_version = config.connection.get("api_version")
            .and_then(|v| v.as_str())
            .unwrap_or("3.19")
            .to_string();

        Ok(Self {
            config,
            server_url,
            site_id,
            api_version,
            client: Client::new(),
            auth_token: None,
        })
    }

    /// Authenticate with Tableau Server
    async fn authenticate(&mut self) -> Result<()> {
        let username = self.config.connection.get("username")
            .and_then(|v| v.as_str())
            .ok_or_else(|| CatalogError::ConfigurationError("username is required".to_string()))?;

        let password = self.config.connection.get("password")
            .and_then(|v| v.as_str());

        let token_name = self.config.connection.get("token_name")
            .and_then(|v| v.as_str());

        let token_value = self.config.connection.get("token_value")
            .and_then(|v| v.as_str());

        // Build auth request based on auth type
        let auth_url = format!(
            "{}/api/{}/auth/signin",
            self.server_url, self.api_version
        );

        let auth_body = if let (Some(name), Some(value)) = (token_name, token_value) {
            // Personal Access Token auth
            serde_json::json!({
                "credentials": {
                    "personalAccessTokenName": name,
                    "personalAccessTokenSecret": value,
                    "site": {
                        "contentUrl": self.site_id
                    }
                }
            })
        } else if let Some(pwd) = password {
            // Username/password auth
            serde_json::json!({
                "credentials": {
                    "name": username,
                    "password": pwd,
                    "site": {
                        "contentUrl": self.site_id
                    }
                }
            })
        } else {
            return Err(CatalogError::ConfigurationError(
                "Either password or token credentials required".to_string()
            ));
        };

        // In real implementation, make the request
        // let response = self.client.post(&auth_url)
        //     .json(&auth_body)
        //     .send()
        //     .await?;
        // let result: AuthResponse = response.json().await?;
        // self.auth_token = Some(result.credentials.token);

        Ok(())
    }

    /// Get all workbooks
    async fn get_workbooks(&self) -> Result<Vec<TableauWorkbook>> {
        // Real implementation would call:
        // GET /api/{version}/sites/{site-id}/workbooks

        Ok(Vec::new())
    }

    /// Get all dashboards for a workbook
    async fn get_dashboards(&self, _workbook_id: &str) -> Result<Vec<TableauDashboard>> {
        // Real implementation would call:
        // GET /api/{version}/sites/{site-id}/workbooks/{workbook-id}/views

        Ok(Vec::new())
    }

    /// Get upstream data sources for a workbook via Metadata API
    async fn get_workbook_upstream(&self, _workbook_id: &str) -> Result<Vec<TableauUpstream>> {
        // Real implementation would use Metadata API GraphQL:
        // query { workbooks(filter: {luid: "..."}) { upstreamTables { name schema database { name } } } }

        Ok(Vec::new())
    }

    pub fn capabilities() -> ConnectorCapabilities {
        ConnectorCapabilities {
            can_discover_assets: true,
            can_discover_lineage: true, // Via Metadata API
            supports_column_lineage: true, // Metadata API has field-level
            supports_streaming: false,
            supports_write: false,
            can_extract_code: false,
            can_extract_schema: false,
        }
    }
}

#[async_trait]
impl Connector for TableauConnector {
    fn platform(&self) -> Platform {
        Platform::Tableau
    }

    fn config(&self) -> &ConnectorConfig {
        &self.config
    }

    async fn health_check(&self) -> Result<ConnectorHealth> {
        // In real implementation, try to authenticate
        Ok(ConnectorHealth {
            is_healthy: true,
            message: format!("Configured for server: {}", self.server_url),
            last_sync: None,
            latency_ms: None,
        })
    }

    async fn discover_assets(&self) -> Result<Vec<DataAsset>> {
        let mut assets = Vec::new();

        // Real implementation structure:
        /*
        let workbooks = self.get_workbooks().await?;

        for wb in workbooks {
            // Create workbook asset
            let mut workbook_asset = DataAsset::new(
                wb.name.clone(),
                AssetLayer::Exposure,
                AssetType::Report,
                Platform::Tableau,
            );

            workbook_asset.id = DataAsset::generate_stable_id(&Platform::Tableau, &wb.id);
            workbook_asset.source_id = Some(wb.id.clone());
            workbook_asset.description = wb.description.clone();
            workbook_asset.access_url = Some(format!("{}/#{}/workbooks/{}", self.server_url, self.site_id, wb.id));
            workbook_asset.updated_at = wb.updated_at;

            if let Some(owner) = &wb.owner {
                workbook_asset.owners.push(Owner {
                    name: owner.name.clone(),
                    email: owner.email.clone(),
                    role: Some("owner".to_string()),
                });
            }

            assets.push(workbook_asset);

            // Get dashboards/views within workbook
            let dashboards = self.get_dashboards(&wb.id).await?;
            for dash in dashboards {
                let mut dash_asset = DataAsset::new(
                    dash.name.clone(),
                    AssetLayer::Exposure,
                    AssetType::Dashboard,
                    Platform::Tableau,
                );

                dash_asset.id = DataAsset::generate_stable_id(&Platform::Tableau, &dash.id);
                dash_asset.source_id = Some(dash.id.clone());
                dash_asset.access_url = dash.content_url.map(|u| {
                    format!("{}/#{}/views/{}", self.server_url, self.site_id, u)
                });

                // Link to parent workbook
                dash_asset.extra.insert(
                    "workbook_id".to_string(),
                    serde_json::Value::String(wb.id.clone())
                );

                assets.push(dash_asset);
            }
        }
        */

        Ok(assets)
    }

    async fn discover_lineage(&self) -> Result<Vec<LineageEdge>> {
        let mut edges = Vec::new();

        // Real implementation - use Metadata API to find upstream tables:
        /*
        let workbooks = self.get_workbooks().await?;

        for wb in workbooks {
            let workbook_id = DataAsset::generate_stable_id(&Platform::Tableau, &wb.id);

            let upstream = self.get_workbook_upstream(&wb.id).await?;
            for up in upstream {
                // Try to match upstream table to known assets
                // This would cross-reference with other connectors' assets
                let source_qualified = format!(
                    "{}.{}.{}",
                    up.database.unwrap_or_default(),
                    up.schema.unwrap_or_default(),
                    up.table_name
                );

                // Create edge - source might be from any platform
                let mut edge = LineageEdge::new(
                    format!("unknown:{}", source_qualified), // Would be resolved by lineage service
                    workbook_id.clone(),
                    LineageType::Consumes,
                    Platform::Tableau,
                );
                edge.confidence = LineageConfidence::Declared;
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

// Tableau API response structures
#[derive(Debug, Deserialize)]
struct TableauWorkbook {
    id: String,
    name: String,
    description: Option<String>,
    project: Option<TableauProject>,
    owner: Option<TableauOwner>,
    updated_at: Option<chrono::DateTime<chrono::Utc>>,
}

#[derive(Debug, Deserialize)]
struct TableauDashboard {
    id: String,
    name: String,
    content_url: Option<String>,
}

#[derive(Debug, Deserialize)]
struct TableauProject {
    id: String,
    name: String,
}

#[derive(Debug, Deserialize)]
struct TableauOwner {
    id: String,
    name: String,
    email: Option<String>,
}

#[derive(Debug, Deserialize)]
struct TableauUpstream {
    table_name: String,
    schema: Option<String>,
    database: Option<String>,
}
