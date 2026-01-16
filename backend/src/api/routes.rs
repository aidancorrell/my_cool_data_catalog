//! API route definitions

use axum::{
    routing::{get, post},
    Router,
};
use std::sync::Arc;

use super::handlers::*;

/// Create the API router with all routes
pub fn create_router(state: Arc<AppState>) -> Router {
    Router::new()
        // Health & Status
        .route("/health", get(health_check))
        .route("/stats", get(get_statistics))

        // Legacy endpoints (backwards compatible with current frontend)
        .route("/models", get(get_models))
        .route("/models/:id", get(get_model_docs))
        .route("/model_docs/:model_name", get(get_model_docs))
        .route("/manifest", get(get_manifest))
        .route("/lineage/:start/:end", get(get_lineage_path))

        // New unified asset endpoints
        .route("/api/v2/assets", get(get_assets))
        .route("/api/v2/assets/:asset_id", get(get_asset))

        // New lineage endpoints
        .route("/api/v2/lineage", get(get_full_lineage))
        .route("/api/v2/lineage/:asset_id", get(get_asset_lineage))

        // Connector management
        .route("/api/v2/connectors", post(add_connector))
        .route("/api/v2/connectors/:connector_id/sync", post(sync_connector))
        .route("/api/v2/sync", post(sync_all))

        // Platform info
        .route("/api/v2/platforms", get(list_platforms))

        // Share state across all routes
        .with_state(state)
}
