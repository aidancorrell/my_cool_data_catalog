//! Core asset types for the unified data catalog schema
//!
//! These models represent data assets from any platform in a normalized format.

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use uuid::Uuid;

/// The layer in the data stack where an asset resides
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Hash)]
#[serde(rename_all = "snake_case")]
pub enum AssetLayer {
    /// Raw data sources (databases, APIs, files, streams)
    Source,
    /// Transformation layer (dbt, Dataform, SQLMesh, Spark)
    Transformation,
    /// Consumption layer (BI tools, notebooks, applications)
    Exposure,
}

/// The type of data asset
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Hash)]
#[serde(rename_all = "snake_case")]
pub enum AssetType {
    // Source types
    Database,
    Schema,
    Table,
    View,
    MaterializedView,
    Stream,
    Topic,
    File,
    Api,

    // Transformation types
    Model,
    Seed,
    Snapshot,
    Macro,
    Test,

    // Exposure types
    Dashboard,
    Report,
    Chart,
    Notebook,
    Application,
    MlModel,
}

/// Materialization strategy for transformations
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Materialization {
    Table,
    View,
    Incremental,
    Ephemeral,
    MaterializedView,
    External,
    Other(String),
}

impl Default for Materialization {
    fn default() -> Self {
        Materialization::View
    }
}

/// Platform/tool that manages this asset
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Hash)]
#[serde(rename_all = "snake_case")]
pub enum Platform {
    // Databases / Warehouses
    Postgres,
    MySQL,
    Snowflake,
    BigQuery,
    Redshift,
    Databricks,
    DuckDB,

    // Data Lakes
    S3,
    Gcs,
    Adls,
    Delta,
    Iceberg,

    // Streaming
    Kafka,
    Kinesis,
    Pubsub,

    // Transformation Tools
    Dbt,
    Dataform,
    SqlMesh,
    Spark,
    Airflow,
    Dagster,
    Prefect,

    // BI / Visualization
    Tableau,
    Looker,
    PowerBi,
    Metabase,
    Mode,
    Sigma,
    Coefficient,
    Hex,

    // Notebooks
    Jupyter,
    Databricks,

    // Other
    Custom(String),
}

/// Column/field metadata
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Column {
    /// Column name
    pub name: String,

    /// Data type (platform-specific or normalized)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub data_type: Option<String>,

    /// Human-readable description
    #[serde(skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,

    /// Whether this column is nullable
    #[serde(default)]
    pub nullable: bool,

    /// Whether this is a primary key
    #[serde(default)]
    pub is_primary_key: bool,

    /// Foreign key reference (if applicable)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub foreign_key: Option<ForeignKey>,

    /// Additional metadata/tags
    #[serde(default, skip_serializing_if = "HashMap::is_empty")]
    pub meta: HashMap<String, serde_json::Value>,
}

/// Foreign key reference
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ForeignKey {
    pub target_asset_id: String,
    pub target_column: String,
}

/// Owner/steward information
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Owner {
    /// Name or identifier
    pub name: String,

    /// Email address
    #[serde(skip_serializing_if = "Option::is_none")]
    pub email: Option<String>,

    /// Role (owner, steward, maintainer)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub role: Option<String>,
}

/// Quality/freshness information
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QualityInfo {
    /// Last time data was refreshed
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_refreshed: Option<DateTime<Utc>>,

    /// Row count (if known)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub row_count: Option<i64>,

    /// Byte size (if known)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub size_bytes: Option<i64>,

    /// Quality score (0-100)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub quality_score: Option<f32>,

    /// Test results
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub test_results: Vec<TestResult>,
}

/// Test result information
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TestResult {
    pub name: String,
    pub status: TestStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub executed_at: Option<DateTime<Utc>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum TestStatus {
    Pass,
    Fail,
    Warn,
    Skipped,
}

/// The core unified data asset representation
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DataAsset {
    /// Unique identifier within the catalog
    pub id: String,

    /// Human-readable name
    pub name: String,

    /// Fully qualified name (database.schema.table)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub qualified_name: Option<String>,

    /// Layer in the data stack
    pub layer: AssetLayer,

    /// Type of asset
    pub asset_type: AssetType,

    /// Platform that manages this asset
    pub platform: Platform,

    /// Human-readable description
    #[serde(skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,

    // --- Location Information ---

    /// Database name
    #[serde(skip_serializing_if = "Option::is_none")]
    pub database: Option<String>,

    /// Schema name
    #[serde(skip_serializing_if = "Option::is_none")]
    pub schema: Option<String>,

    /// Catalog name (for platforms with 3-level namespace)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub catalog: Option<String>,

    // --- Transformation Specific ---

    /// Materialization type (for transformation assets)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub materialization: Option<Materialization>,

    /// Raw SQL/code (for transformations)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub raw_code: Option<String>,

    /// Compiled SQL/code (for transformations)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub compiled_code: Option<String>,

    // --- Schema Information ---

    /// Column definitions
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub columns: Vec<Column>,

    /// Primary key columns
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub primary_keys: Vec<String>,

    // --- Metadata ---

    /// Tags for categorization
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub tags: Vec<String>,

    /// Labels (key-value pairs)
    #[serde(default, skip_serializing_if = "HashMap::is_empty")]
    pub labels: HashMap<String, String>,

    /// Owners/stewards
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub owners: Vec<Owner>,

    /// Quality/freshness info
    #[serde(skip_serializing_if = "Option::is_none")]
    pub quality: Option<QualityInfo>,

    // --- Source Reference ---

    /// Original unique ID from source platform
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source_id: Option<String>,

    /// URL to view in source platform
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source_url: Option<String>,

    /// File path (for file-based assets)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub file_path: Option<String>,

    // --- Exposure Specific ---

    /// URL to access the exposure (dashboard, report)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub access_url: Option<String>,

    /// Refresh schedule (cron expression or description)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub refresh_schedule: Option<String>,

    // --- Timestamps ---

    /// When this asset was created
    #[serde(skip_serializing_if = "Option::is_none")]
    pub created_at: Option<DateTime<Utc>>,

    /// When this asset was last modified
    #[serde(skip_serializing_if = "Option::is_none")]
    pub updated_at: Option<DateTime<Utc>>,

    /// When this record was synced to the catalog
    #[serde(skip_serializing_if = "Option::is_none")]
    pub synced_at: Option<DateTime<Utc>>,

    // --- Extra ---

    /// Platform-specific metadata
    #[serde(default, skip_serializing_if = "HashMap::is_empty")]
    pub extra: HashMap<String, serde_json::Value>,
}

impl DataAsset {
    /// Create a new data asset with minimal required fields
    pub fn new(
        name: impl Into<String>,
        layer: AssetLayer,
        asset_type: AssetType,
        platform: Platform,
    ) -> Self {
        Self {
            id: Uuid::new_v4().to_string(),
            name: name.into(),
            qualified_name: None,
            layer,
            asset_type,
            platform,
            description: None,
            database: None,
            schema: None,
            catalog: None,
            materialization: None,
            raw_code: None,
            compiled_code: None,
            columns: Vec::new(),
            primary_keys: Vec::new(),
            tags: Vec::new(),
            labels: HashMap::new(),
            owners: Vec::new(),
            quality: None,
            source_id: None,
            source_url: None,
            file_path: None,
            access_url: None,
            refresh_schedule: None,
            created_at: None,
            updated_at: None,
            synced_at: Some(Utc::now()),
            extra: HashMap::new(),
        }
    }

    /// Build the qualified name from components
    pub fn build_qualified_name(&mut self) {
        let parts: Vec<&str> = [
            self.catalog.as_deref(),
            self.database.as_deref(),
            self.schema.as_deref(),
            Some(self.name.as_str()),
        ]
        .into_iter()
        .flatten()
        .collect();

        self.qualified_name = Some(parts.join("."));
    }

    /// Create a stable ID from platform and source ID
    pub fn generate_stable_id(platform: &Platform, source_id: &str) -> String {
        format!("{}:{}", platform_to_string(platform), source_id)
    }
}

fn platform_to_string(platform: &Platform) -> &'static str {
    match platform {
        Platform::Postgres => "postgres",
        Platform::MySQL => "mysql",
        Platform::Snowflake => "snowflake",
        Platform::BigQuery => "bigquery",
        Platform::Redshift => "redshift",
        Platform::Databricks => "databricks",
        Platform::DuckDB => "duckdb",
        Platform::S3 => "s3",
        Platform::Gcs => "gcs",
        Platform::Adls => "adls",
        Platform::Delta => "delta",
        Platform::Iceberg => "iceberg",
        Platform::Kafka => "kafka",
        Platform::Kinesis => "kinesis",
        Platform::Pubsub => "pubsub",
        Platform::Dbt => "dbt",
        Platform::Dataform => "dataform",
        Platform::SqlMesh => "sqlmesh",
        Platform::Spark => "spark",
        Platform::Airflow => "airflow",
        Platform::Dagster => "dagster",
        Platform::Prefect => "prefect",
        Platform::Tableau => "tableau",
        Platform::Looker => "looker",
        Platform::PowerBi => "powerbi",
        Platform::Metabase => "metabase",
        Platform::Mode => "mode",
        Platform::Sigma => "sigma",
        Platform::Coefficient => "coefficient",
        Platform::Hex => "hex",
        Platform::Jupyter => "jupyter",
        Platform::Custom(_) => "custom",
    }
}
