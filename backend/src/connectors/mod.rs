//! Connector implementations for various data platforms
//!
//! This module contains connectors for:
//! - **Sources**: Postgres, Snowflake, BigQuery, S3, etc.
//! - **Transformations**: dbt, Dataform, SQLMesh
//! - **Exposures**: Tableau, Looker, Metabase, etc.

pub mod dbt;
pub mod postgres;
pub mod snowflake;
pub mod bigquery;
pub mod tableau;
pub mod looker;

// Re-export connectors
pub use dbt::DbtConnector;
pub use postgres::PostgresConnector;
pub use snowflake::SnowflakeConnector;
pub use bigquery::BigQueryConnector;
pub use tableau::TableauConnector;
pub use looker::LookerConnector;

use crate::domain::{ConnectorConfig, ConnectorRegistry, Platform};
use crate::error::CatalogError;

/// Create a connector registry with all available connectors
pub fn create_connector_registry() -> ConnectorRegistry {
    let mut registry = ConnectorRegistry::new();

    // Register transformation connectors
    registry.register(Platform::Dbt, |config| {
        Ok(Box::new(DbtConnector::new(config)?))
    });

    // Register source connectors
    registry.register(Platform::Postgres, |config| {
        Ok(Box::new(PostgresConnector::new(config)?))
    });

    registry.register(Platform::Snowflake, |config| {
        Ok(Box::new(SnowflakeConnector::new(config)?))
    });

    registry.register(Platform::BigQuery, |config| {
        Ok(Box::new(BigQueryConnector::new(config)?))
    });

    // Register exposure connectors
    registry.register(Platform::Tableau, |config| {
        Ok(Box::new(TableauConnector::new(config)?))
    });

    registry.register(Platform::Looker, |config| {
        Ok(Box::new(LookerConnector::new(config)?))
    });

    registry
}
