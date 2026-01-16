//! Data Catalog Backend
//!
//! A unified data catalog service that aggregates metadata from multiple
//! data platforms including:
//!
//! - **Sources**: PostgreSQL, Snowflake, BigQuery, S3, etc.
//! - **Transformations**: dbt, Dataform, SQLMesh
//! - **Exposures**: Tableau, Looker, Metabase, etc.

mod api;
mod connectors;
mod domain;
mod error;
mod services;

// Keep legacy modules for backwards compatibility during transition
mod dbt;
mod lineage;
mod models;
mod routes;
mod utils;

use std::net::SocketAddr;
use std::sync::Arc;

use axum::http::{header, Method};
use tower_http::cors::{Any, CorsLayer};
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

use api::{create_router, handlers::AppState};

#[tokio::main]
async fn main() {
    // Initialize tracing
    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "data_catalog_backend=info,tower_http=info".into()),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();

    tracing::info!("Starting Data Catalog Backend v2.0");
    tracing::info!("Supported platforms: dbt, PostgreSQL, Snowflake, BigQuery, Tableau, Looker");

    // Create application state
    let state = Arc::new(AppState::new());

    // Initialize default connectors
    if let Err(e) = state.initialize_default_connectors().await {
        tracing::warn!("Failed to initialize default connectors: {}", e);
        tracing::info!("Falling back to legacy dbt-only mode");
    } else {
        tracing::info!("Default connectors initialized successfully");
    }

    // Configure CORS
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods([Method::GET, Method::POST, Method::PUT, Method::DELETE, Method::OPTIONS])
        .allow_headers([header::CONTENT_TYPE, header::AUTHORIZATION, header::ACCEPT]);

    // Build router with new architecture
    let app = create_router(state).layer(cors);

    // Start server
    let addr = SocketAddr::from(([0, 0, 0, 0], 3000));
    tracing::info!("Server listening on http://{}", addr);

    let listener = tokio::net::TcpListener::bind(addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
