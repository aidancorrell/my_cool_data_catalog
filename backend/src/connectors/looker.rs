//! Looker Connector
//!
//! Extracts explores, looks, dashboards, and LookML models from Looker.
//! Uses the Looker API for metadata and lineage discovery.

use async_trait::async_trait;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

use crate::domain::{
    AssetLayer, AssetType, Connector, ConnectorCapabilities, ConnectorConfig, ConnectorHealth,
    DataAsset, LineageConfidence, LineageEdge, LineageType, Owner, Platform, SyncResult,
};
use crate::error::{CatalogError, Result};

/// Looker connector implementation
pub struct LookerConnector {
    config: ConnectorConfig,
    base_url: String,
    client_id: String,
    client_secret: String,
    client: Client,
    access_token: Option<String>,
}

impl LookerConnector {
    pub fn new(config: ConnectorConfig) -> Result<Self> {
        let base_url = config.connection.get("base_url")
            .and_then(|v| v.as_str())
            .ok_or_else(|| CatalogError::ConfigurationError("base_url is required".to_string()))?
            .trim_end_matches('/')
            .to_string();

        let client_id = config.connection.get("client_id")
            .and_then(|v| v.as_str())
            .ok_or_else(|| CatalogError::ConfigurationError("client_id is required".to_string()))?
            .to_string();

        let client_secret = config.connection.get("client_secret")
            .and_then(|v| v.as_str())
            .ok_or_else(|| CatalogError::ConfigurationError("client_secret is required".to_string()))?
            .to_string();

        Ok(Self {
            config,
            base_url,
            client_id,
            client_secret,
            client: Client::new(),
            access_token: None,
        })
    }

    /// Authenticate with Looker API
    async fn authenticate(&mut self) -> Result<()> {
        let auth_url = format!("{}/api/4.0/login", self.base_url);

        // Real implementation would make OAuth request:
        // let response = self.client.post(&auth_url)
        //     .form(&[("client_id", &self.client_id), ("client_secret", &self.client_secret)])
        //     .send()
        //     .await?;
        // let result: AuthResponse = response.json().await?;
        // self.access_token = Some(result.access_token);

        Ok(())
    }

    /// Get all LookML models
    async fn get_lookml_models(&self) -> Result<Vec<LookerModel>> {
        // GET /api/4.0/lookml_models
        Ok(Vec::new())
    }

    /// Get explores for a model
    async fn get_explores(&self, _model_name: &str) -> Result<Vec<LookerExplore>> {
        // GET /api/4.0/lookml_models/{model_name}/explores
        Ok(Vec::new())
    }

    /// Get all dashboards
    async fn get_dashboards(&self) -> Result<Vec<LookerDashboard>> {
        // GET /api/4.0/dashboards
        Ok(Vec::new())
    }

    /// Get all looks
    async fn get_looks(&self) -> Result<Vec<LookerLook>> {
        // GET /api/4.0/looks
        Ok(Vec::new())
    }

    /// Get SQL for a query (to extract lineage)
    async fn get_query_sql(&self, _query_id: &str) -> Result<Option<String>> {
        // GET /api/4.0/queries/{query_id}
        Ok(None)
    }

    /// Get explore field-level details including source tables
    async fn get_explore_details(&self, _model: &str, _explore: &str) -> Result<Option<LookerExploreDetails>> {
        // GET /api/4.0/lookml_models/{model}/explores/{explore}
        Ok(None)
    }

    pub fn capabilities() -> ConnectorCapabilities {
        ConnectorCapabilities {
            can_discover_assets: true,
            can_discover_lineage: true, // Via explores and derived tables
            supports_column_lineage: true, // LookML has field mappings
            supports_streaming: false,
            supports_write: false,
            can_extract_code: true, // Can get LookML and SQL
            can_extract_schema: true,
        }
    }
}

#[async_trait]
impl Connector for LookerConnector {
    fn platform(&self) -> Platform {
        Platform::Looker
    }

    fn config(&self) -> &ConnectorConfig {
        &self.config
    }

    async fn health_check(&self) -> Result<ConnectorHealth> {
        Ok(ConnectorHealth {
            is_healthy: true,
            message: format!("Configured for instance: {}", self.base_url),
            last_sync: None,
            latency_ms: None,
        })
    }

    async fn discover_assets(&self) -> Result<Vec<DataAsset>> {
        let mut assets = Vec::new();

        // Real implementation structure:
        /*
        // 1. Get LookML Models and Explores
        let models = self.get_lookml_models().await?;
        for model in models {
            let explores = self.get_explores(&model.name).await?;

            for explore in explores {
                let mut asset = DataAsset::new(
                    format!("{}.{}", model.name, explore.name),
                    AssetLayer::Transformation, // Explores are semantic layer
                    AssetType::Model,
                    Platform::Looker,
                );

                asset.id = DataAsset::generate_stable_id(
                    &Platform::Looker,
                    &format!("explore:{}.{}", model.name, explore.name)
                );
                asset.description = explore.description.clone();

                // Get field details if available
                if let Ok(Some(details)) = self.get_explore_details(&model.name, &explore.name).await {
                    // Add fields as columns
                    for field in details.fields.unwrap_or_default() {
                        asset.columns.push(Column {
                            name: field.name,
                            data_type: field.field_type,
                            description: field.description,
                            nullable: true,
                            is_primary_key: field.is_primary_key.unwrap_or(false),
                            foreign_key: None,
                            meta: HashMap::new(),
                        });
                    }

                    // Store SQL table reference
                    if let Some(sql_table) = details.sql_table_name {
                        asset.extra.insert(
                            "sql_table_name".to_string(),
                            serde_json::Value::String(sql_table)
                        );
                    }
                }

                asset.access_url = Some(format!(
                    "{}/explore/{}/{}",
                    self.base_url, model.name, explore.name
                ));

                assets.push(asset);
            }
        }

        // 2. Get Dashboards
        let dashboards = self.get_dashboards().await?;
        for dash in dashboards {
            let mut asset = DataAsset::new(
                dash.title.clone(),
                AssetLayer::Exposure,
                AssetType::Dashboard,
                Platform::Looker,
            );

            asset.id = DataAsset::generate_stable_id(
                &Platform::Looker,
                &format!("dashboard:{}", dash.id)
            );
            asset.source_id = Some(dash.id.clone());
            asset.description = dash.description.clone();
            asset.access_url = Some(format!("{}/dashboards/{}", self.base_url, dash.id));

            if let Some(user) = dash.user {
                asset.owners.push(Owner {
                    name: user.display_name.unwrap_or(user.email.clone().unwrap_or_default()),
                    email: user.email,
                    role: Some("creator".to_string()),
                });
            }

            // Store referenced explores for lineage
            if let Some(elements) = dash.dashboard_elements {
                let explores: Vec<String> = elements
                    .iter()
                    .filter_map(|e| e.query.as_ref())
                    .filter_map(|q| q.model.as_ref().zip(q.view.as_ref()))
                    .map(|(m, v)| format!("{}.{}", m, v))
                    .collect();

                asset.extra.insert(
                    "source_explores".to_string(),
                    serde_json::Value::Array(
                        explores.into_iter()
                            .map(serde_json::Value::String)
                            .collect()
                    )
                );
            }

            assets.push(asset);
        }

        // 3. Get Looks
        let looks = self.get_looks().await?;
        for look in looks {
            let mut asset = DataAsset::new(
                look.title.clone(),
                AssetLayer::Exposure,
                AssetType::Report,
                Platform::Looker,
            );

            asset.id = DataAsset::generate_stable_id(
                &Platform::Looker,
                &format!("look:{}", look.id)
            );
            asset.source_id = Some(look.id.to_string());
            asset.description = look.description.clone();
            asset.access_url = Some(format!("{}/looks/{}", self.base_url, look.id));

            assets.push(asset);
        }
        */

        Ok(assets)
    }

    async fn discover_lineage(&self) -> Result<Vec<LineageEdge>> {
        let mut edges = Vec::new();

        // Real implementation:
        /*
        // 1. Explore -> Database Table lineage (from sql_table_name and derived tables)
        let models = self.get_lookml_models().await?;
        for model in models {
            let explores = self.get_explores(&model.name).await?;
            for explore in explores {
                let explore_id = DataAsset::generate_stable_id(
                    &Platform::Looker,
                    &format!("explore:{}.{}", model.name, explore.name)
                );

                if let Ok(Some(details)) = self.get_explore_details(&model.name, &explore.name).await {
                    // sql_table_name points to source table
                    if let Some(sql_table) = details.sql_table_name {
                        let mut edge = LineageEdge::new(
                            format!("unresolved:{}", sql_table),
                            explore_id.clone(),
                            LineageType::Transformation,
                            Platform::Looker,
                        );
                        edge.confidence = LineageConfidence::Declared;
                        edges.push(edge);
                    }

                    // Derived tables have their own SQL
                    for join in details.joins.unwrap_or_default() {
                        if let Some(sql_on) = join.sql_on {
                            // Parse SQL to find source tables
                            // This would need SQL parsing logic
                        }
                    }
                }
            }
        }

        // 2. Dashboard/Look -> Explore lineage
        let dashboards = self.get_dashboards().await?;
        for dash in dashboards {
            let dash_id = DataAsset::generate_stable_id(
                &Platform::Looker,
                &format!("dashboard:{}", dash.id)
            );

            if let Some(elements) = dash.dashboard_elements {
                for element in elements {
                    if let Some(query) = element.query {
                        if let (Some(model), Some(view)) = (query.model, query.view) {
                            let explore_id = DataAsset::generate_stable_id(
                                &Platform::Looker,
                                &format!("explore:{}.{}", model, view)
                            );

                            let mut edge = LineageEdge::new(
                                explore_id,
                                dash_id.clone(),
                                LineageType::Consumes,
                                Platform::Looker,
                            );
                            edge.confidence = LineageConfidence::Declared;
                            edges.push(edge);
                        }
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

// Looker API response structures
#[derive(Debug, Deserialize)]
struct LookerModel {
    name: String,
    label: Option<String>,
}

#[derive(Debug, Deserialize)]
struct LookerExplore {
    name: String,
    label: Option<String>,
    description: Option<String>,
}

#[derive(Debug, Deserialize)]
struct LookerExploreDetails {
    name: String,
    sql_table_name: Option<String>,
    fields: Option<Vec<LookerField>>,
    joins: Option<Vec<LookerJoin>>,
}

#[derive(Debug, Deserialize)]
struct LookerField {
    name: String,
    #[serde(rename = "type")]
    field_type: Option<String>,
    description: Option<String>,
    is_primary_key: Option<bool>,
    sql: Option<String>,
}

#[derive(Debug, Deserialize)]
struct LookerJoin {
    name: String,
    sql_on: Option<String>,
    sql_table_name: Option<String>,
}

#[derive(Debug, Deserialize)]
struct LookerDashboard {
    id: String,
    title: String,
    description: Option<String>,
    user: Option<LookerUser>,
    dashboard_elements: Option<Vec<LookerDashboardElement>>,
}

#[derive(Debug, Deserialize)]
struct LookerDashboardElement {
    query: Option<LookerQuery>,
}

#[derive(Debug, Deserialize)]
struct LookerQuery {
    model: Option<String>,
    view: Option<String>,
}

#[derive(Debug, Deserialize)]
struct LookerLook {
    id: i64,
    title: String,
    description: Option<String>,
    query: Option<LookerQuery>,
}

#[derive(Debug, Deserialize)]
struct LookerUser {
    id: i64,
    email: Option<String>,
    display_name: Option<String>,
}
