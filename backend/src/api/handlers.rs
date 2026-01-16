//! API request handlers

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    response::IntoResponse,
    Json,
};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Arc;

use crate::domain::{
    AssetLayer, AssetType, ConnectorConfig, DataAsset, LineageDirection, LineageGraph, Platform,
};
use crate::error::CatalogError;
use crate::services::{CatalogService, LineageService, SearchFilters};

/// Application state shared across handlers
pub struct AppState {
    pub catalog: CatalogService,
}

impl AppState {
    pub fn new() -> Self {
        Self {
            catalog: CatalogService::new(),
        }
    }

    pub async fn initialize_default_connectors(&self) -> Result<(), CatalogError> {
        // Add default dbt connector
        let dbt_config = ConnectorConfig {
            id: "dbt-default".to_string(),
            name: "Default dbt Project".to_string(),
            platform: Platform::Dbt,
            enabled: true,
            connection: {
                let mut map = HashMap::new();
                map.insert(
                    "project_dir".to_string(),
                    serde_json::Value::String("/backend/dbt_project".to_string()),
                );
                map
            },
            filters: Default::default(),
            sync_schedule: None,
        };

        self.catalog.add_connector(dbt_config).await?;
        self.catalog.sync_all().await;

        Ok(())
    }
}

// ============================================================================
// Query Parameters
// ============================================================================

#[derive(Debug, Deserialize)]
pub struct SearchParams {
    pub q: Option<String>,
    pub layer: Option<String>,
    pub platform: Option<String>,
    pub asset_type: Option<String>,
    pub tags: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct LineageParams {
    pub direction: Option<String>,
    pub depth: Option<u32>,
}

// ============================================================================
// Response Types
// ============================================================================

#[derive(Serialize)]
pub struct HealthResponse {
    pub status: String,
    pub connectors: HashMap<String, ConnectorHealthResponse>,
}

#[derive(Serialize)]
pub struct ConnectorHealthResponse {
    pub is_healthy: bool,
    pub message: String,
}

#[derive(Serialize)]
pub struct ModelsListResponse {
    pub models: Vec<String>,
}

/// Legacy response format for backwards compatibility with frontend
#[derive(Serialize)]
pub struct ModelDocsResponse {
    pub general: ModelGeneralInfo,
    pub columns: Vec<ColumnInfo>,
    pub sql: SqlInfo,
}

#[derive(Serialize)]
pub struct ModelGeneralInfo {
    pub name: String,
    pub description: Option<String>,
    pub materialized: Option<String>,
    pub schema: Option<String>,
    pub database: Option<String>,
    pub primary_keys: Vec<String>,
    pub tags: Vec<String>,
}

#[derive(Serialize)]
pub struct ColumnInfo {
    pub name: String,
    #[serde(rename = "type")]
    pub data_type: Option<String>,
    pub description: Option<String>,
}

#[derive(Serialize)]
pub struct SqlInfo {
    pub relation_name: Option<String>,
    pub raw_code: Option<String>,
}

/// Legacy lineage response for backwards compatibility
#[derive(Serialize)]
pub struct LegacyLineageResponse {
    pub models: Vec<LegacyModelInfo>,
}

#[derive(Serialize)]
pub struct LegacyModelInfo {
    pub name: String,
    pub schema: Option<String>,
    pub materialization: Option<String>,
    pub tags: Vec<String>,
    pub depends_on: LegacyDependsOn,
}

#[derive(Serialize)]
pub struct LegacyDependsOn {
    pub nodes: Vec<String>,
}

// ============================================================================
// Handlers
// ============================================================================

/// Health check endpoint
pub async fn health_check(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let health = state.catalog.health_check_all().await;

    let connectors: HashMap<String, ConnectorHealthResponse> = health
        .into_iter()
        .map(|(id, h)| {
            (
                id,
                ConnectorHealthResponse {
                    is_healthy: h.is_healthy,
                    message: h.message,
                },
            )
        })
        .collect();

    let status = if connectors.values().all(|c| c.is_healthy) {
        "healthy"
    } else {
        "degraded"
    };

    Json(HealthResponse {
        status: status.to_string(),
        connectors,
    })
}

/// Get catalog statistics
pub async fn get_statistics(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let stats = state.catalog.get_statistics().await;
    Json(stats)
}

/// List all model names (legacy endpoint for frontend compatibility)
pub async fn get_models(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let assets = state.catalog.get_all_assets().await;

    let model_names: Vec<String> = assets
        .iter()
        .filter(|a| matches!(a.asset_type, AssetType::Model | AssetType::Table | AssetType::View))
        .map(|a| a.name.clone())
        .collect();

    Json(model_names)
}

/// Get all assets with optional filtering
pub async fn get_assets(
    State(state): State<Arc<AppState>>,
    Query(params): Query<SearchParams>,
) -> impl IntoResponse {
    let filters = SearchFilters {
        layers: params.layer.map(|l| {
            l.split(',')
                .filter_map(|s| match s.trim().to_lowercase().as_str() {
                    "source" => Some(AssetLayer::Source),
                    "transformation" => Some(AssetLayer::Transformation),
                    "exposure" => Some(AssetLayer::Exposure),
                    _ => None,
                })
                .collect()
        }),
        platforms: None, // Could parse from params.platform
        asset_types: None, // Could parse from params.asset_type
        tags: params.tags.map(|t| t.split(',').map(String::from).collect()),
        databases: None,
        schemas: None,
    };

    let assets = state
        .catalog
        .search_assets(&params.q.unwrap_or_default(), filters)
        .await;

    Json(assets)
}

/// Get a specific asset by ID
pub async fn get_asset(
    State(state): State<Arc<AppState>>,
    Path(asset_id): Path<String>,
) -> Result<Json<DataAsset>, CatalogError> {
    state
        .catalog
        .get_asset(&asset_id)
        .await
        .ok_or_else(|| CatalogError::NotFound(format!("Asset not found: {}", asset_id)))
        .map(Json)
}

/// Get model documentation (legacy endpoint for frontend compatibility)
pub async fn get_model_docs(
    State(state): State<Arc<AppState>>,
    Path(model_name): Path<String>,
) -> Result<Json<ModelDocsResponse>, CatalogError> {
    // Find asset by name
    let asset = state
        .catalog
        .get_asset_by_name(&model_name)
        .await
        .ok_or_else(|| CatalogError::NotFound(format!("Model not found: {}", model_name)))?;

    // Convert to legacy format
    let response = ModelDocsResponse {
        general: ModelGeneralInfo {
            name: asset.name.clone(),
            description: asset.description.clone(),
            materialized: asset.materialization.as_ref().map(|m| format!("{:?}", m).to_lowercase()),
            schema: asset.schema.clone(),
            database: asset.database.clone(),
            primary_keys: asset.primary_keys.clone(),
            tags: asset.tags.clone(),
        },
        columns: asset
            .columns
            .iter()
            .map(|c| ColumnInfo {
                name: c.name.clone(),
                data_type: c.data_type.clone(),
                description: c.description.clone(),
            })
            .collect(),
        sql: SqlInfo {
            relation_name: asset.qualified_name.clone(),
            raw_code: asset.raw_code.clone(),
        },
    };

    Ok(Json(response))
}

/// Get raw manifest (legacy endpoint)
pub async fn get_manifest(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let assets = state.catalog.get_all_assets().await;

    // Build manifest-like structure
    let mut nodes: HashMap<String, serde_json::Value> = HashMap::new();

    for asset in assets {
        let node = serde_json::json!({
            "unique_id": asset.source_id.clone().unwrap_or(asset.id.clone()),
            "name": asset.name,
            "resource_type": format!("{:?}", asset.asset_type).to_lowercase(),
            "database": asset.database,
            "schema": asset.schema,
            "description": asset.description,
            "config": {
                "materialized": asset.materialization.as_ref().map(|m| format!("{:?}", m).to_lowercase()),
            },
            "columns": asset.columns.iter().map(|c| {
                (c.name.clone(), serde_json::json!({
                    "name": c.name,
                    "data_type": c.data_type,
                    "description": c.description,
                }))
            }).collect::<HashMap<_, _>>(),
            "tags": asset.tags,
        });

        nodes.insert(
            asset.source_id.clone().unwrap_or(asset.id.clone()),
            node,
        );
    }

    Json(serde_json::json!({
        "nodes": nodes,
    }))
}

/// Get lineage between two nodes (legacy endpoint)
pub async fn get_lineage_path(
    State(state): State<Arc<AppState>>,
    Path((start, end)): Path<(String, String)>,
) -> Result<Json<LegacyLineageResponse>, CatalogError> {
    let lineage_service = LineageService::new(&state.catalog);

    // Find assets by name
    let start_asset = state.catalog.get_asset_by_name(&start).await;
    let end_asset = state.catalog.get_asset_by_name(&end).await;

    let (start_id, end_id) = match (start_asset, end_asset) {
        (Some(s), Some(e)) => (s.id, e.id),
        _ => {
            // Fall back to using names as IDs
            (format!("dbt:model.{}", start), format!("dbt:model.{}", end))
        }
    };

    // Get all assets to find the path
    let assets = state.catalog.get_all_assets().await;
    let edges = state.catalog.get_all_edges().await;

    // Build models that are in the lineage
    let mut models = Vec::new();

    for asset in &assets {
        // Find upstream dependencies for this asset
        let upstream: Vec<String> = edges
            .iter()
            .filter(|e| e.target_id == asset.id)
            .map(|e| {
                // Extract model name from source_id
                e.source_id
                    .split(':')
                    .last()
                    .unwrap_or(&e.source_id)
                    .to_string()
            })
            .collect();

        models.push(LegacyModelInfo {
            name: asset.name.clone(),
            schema: asset.schema.clone(),
            materialization: asset.materialization.as_ref().map(|m| format!("{:?}", m).to_lowercase()),
            tags: asset.tags.clone(),
            depends_on: LegacyDependsOn { nodes: upstream },
        });
    }

    Ok(Json(LegacyLineageResponse { models }))
}

/// Get lineage graph for an asset (new endpoint)
pub async fn get_asset_lineage(
    State(state): State<Arc<AppState>>,
    Path(asset_id): Path<String>,
    Query(params): Query<LineageParams>,
) -> Result<Json<LineageGraph>, CatalogError> {
    let lineage_service = LineageService::new(&state.catalog);

    let direction = match params.direction.as_deref() {
        Some("upstream") => LineageDirection::Upstream,
        Some("downstream") => LineageDirection::Downstream,
        _ => LineageDirection::Both,
    };

    lineage_service
        .get_asset_lineage(&asset_id, direction, params.depth)
        .await
        .map(Json)
}

/// Get full lineage graph (new endpoint)
pub async fn get_full_lineage(
    State(state): State<Arc<AppState>>,
) -> Result<Json<LineageGraph>, CatalogError> {
    let lineage_service = LineageService::new(&state.catalog);
    lineage_service.build_full_graph().await.map(Json)
}

/// Sync a connector
pub async fn sync_connector(
    State(state): State<Arc<AppState>>,
    Path(connector_id): Path<String>,
) -> Result<Json<serde_json::Value>, CatalogError> {
    let result = state.catalog.sync_connector(&connector_id).await?;

    Ok(Json(serde_json::json!({
        "success": true,
        "result": {
            "assets_discovered": result.assets_discovered,
            "assets_created": result.assets_created,
            "edges_discovered": result.edges_discovered,
            "duration_ms": result.duration_ms,
        }
    })))
}

/// Sync all connectors
pub async fn sync_all(
    State(state): State<Arc<AppState>>,
) -> impl IntoResponse {
    let results = state.catalog.sync_all().await;

    let response: HashMap<String, serde_json::Value> = results
        .into_iter()
        .map(|(id, result)| {
            let value = match result {
                Ok(r) => serde_json::json!({
                    "success": true,
                    "assets_discovered": r.assets_discovered,
                    "duration_ms": r.duration_ms,
                }),
                Err(e) => serde_json::json!({
                    "success": false,
                    "error": e.to_string(),
                }),
            };
            (id, value)
        })
        .collect();

    Json(response)
}

/// Add a new connector
pub async fn add_connector(
    State(state): State<Arc<AppState>>,
    Json(config): Json<ConnectorConfig>,
) -> Result<Json<serde_json::Value>, CatalogError> {
    state.catalog.add_connector(config.clone()).await?;

    Ok(Json(serde_json::json!({
        "success": true,
        "connector_id": config.id,
    })))
}

/// List supported platforms
pub async fn list_platforms(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let platforms: Vec<String> = state
        .catalog
        .supported_platforms()
        .into_iter()
        .map(|p| format!("{:?}", p).to_lowercase())
        .collect();

    Json(platforms)
}
