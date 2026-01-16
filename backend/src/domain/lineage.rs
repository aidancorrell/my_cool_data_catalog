//! Lineage models for tracking data flow across the ecosystem
//!
//! Supports both asset-level and column-level lineage.

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

use super::asset::{AssetLayer, AssetType, Platform};

/// Type of lineage relationship
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum LineageType {
    /// Direct data dependency (SELECT FROM)
    DataFlow,
    /// Transformation dependency (uses output of)
    Transformation,
    /// Copy/clone relationship
    Copy,
    /// Derived/aggregated from
    Derived,
    /// Exposure consumes data
    Consumes,
    /// Schema reference (foreign key, etc.)
    Reference,
}

/// Confidence level of lineage relationship
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum LineageConfidence {
    /// Explicitly declared (e.g., dbt ref())
    Declared,
    /// Inferred from SQL parsing
    Inferred,
    /// Manually curated
    Manual,
    /// Uncertain/possible relationship
    Uncertain,
}

/// An edge in the lineage graph
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LineageEdge {
    /// Source asset ID
    pub source_id: String,

    /// Target asset ID
    pub target_id: String,

    /// Type of relationship
    pub lineage_type: LineageType,

    /// How confident are we in this relationship
    #[serde(default = "default_confidence")]
    pub confidence: LineageConfidence,

    /// Column-level lineage (source_column -> target_column)
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub column_mappings: Vec<ColumnMapping>,

    /// Transformation logic/expression (if applicable)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub transformation: Option<String>,

    /// Platform that reported this lineage
    pub reported_by: Platform,

    /// When this edge was discovered/updated
    #[serde(skip_serializing_if = "Option::is_none")]
    pub discovered_at: Option<DateTime<Utc>>,

    /// Additional metadata
    #[serde(default, skip_serializing_if = "HashMap::is_empty")]
    pub meta: HashMap<String, serde_json::Value>,
}

fn default_confidence() -> LineageConfidence {
    LineageConfidence::Inferred
}

impl LineageEdge {
    pub fn new(
        source_id: impl Into<String>,
        target_id: impl Into<String>,
        lineage_type: LineageType,
        reported_by: Platform,
    ) -> Self {
        Self {
            source_id: source_id.into(),
            target_id: target_id.into(),
            lineage_type,
            confidence: LineageConfidence::Inferred,
            column_mappings: Vec::new(),
            transformation: None,
            reported_by,
            discovered_at: Some(Utc::now()),
            meta: HashMap::new(),
        }
    }

    pub fn with_confidence(mut self, confidence: LineageConfidence) -> Self {
        self.confidence = confidence;
        self
    }

    pub fn with_column_mapping(mut self, mapping: ColumnMapping) -> Self {
        self.column_mappings.push(mapping);
        self
    }
}

/// Column-level lineage mapping
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ColumnMapping {
    /// Source column name
    pub source_column: String,

    /// Target column name
    pub target_column: String,

    /// Transformation expression (e.g., "UPPER(source_column)")
    #[serde(skip_serializing_if = "Option::is_none")]
    pub transformation: Option<String>,
}

/// A node in the lineage graph (lightweight reference)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LineageNode {
    /// Asset ID
    pub id: String,

    /// Asset name
    pub name: String,

    /// Layer in the stack
    pub layer: AssetLayer,

    /// Asset type
    pub asset_type: AssetType,

    /// Platform
    pub platform: Platform,

    /// Materialization (if applicable)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub materialization: Option<String>,

    /// Database.schema.name
    #[serde(skip_serializing_if = "Option::is_none")]
    pub qualified_name: Option<String>,

    /// Description snippet
    #[serde(skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,

    /// Tags
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub tags: Vec<String>,
}

/// The complete lineage graph
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LineageGraph {
    /// All nodes in the graph
    pub nodes: Vec<LineageNode>,

    /// All edges in the graph
    pub edges: Vec<LineageEdge>,

    /// Metadata about the graph
    #[serde(skip_serializing_if = "Option::is_none")]
    pub metadata: Option<LineageMetadata>,
}

/// Metadata about the lineage graph
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LineageMetadata {
    /// When this graph was generated
    pub generated_at: DateTime<Utc>,

    /// Root node (if computing from a specific node)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub root_node: Option<String>,

    /// Direction of traversal
    #[serde(skip_serializing_if = "Option::is_none")]
    pub direction: Option<LineageDirection>,

    /// Max depth traversed
    #[serde(skip_serializing_if = "Option::is_none")]
    pub max_depth: Option<u32>,
}

/// Direction for lineage traversal
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum LineageDirection {
    /// Follow upstream dependencies
    Upstream,
    /// Follow downstream dependents
    Downstream,
    /// Both directions
    Both,
}

impl LineageGraph {
    pub fn new() -> Self {
        Self {
            nodes: Vec::new(),
            edges: Vec::new(),
            metadata: Some(LineageMetadata {
                generated_at: Utc::now(),
                root_node: None,
                direction: None,
                max_depth: None,
            }),
        }
    }

    /// Get all upstream nodes for a given node ID
    pub fn get_upstream(&self, node_id: &str) -> Vec<&LineageNode> {
        let upstream_ids: Vec<&str> = self
            .edges
            .iter()
            .filter(|e| e.target_id == node_id)
            .map(|e| e.source_id.as_str())
            .collect();

        self.nodes
            .iter()
            .filter(|n| upstream_ids.contains(&n.id.as_str()))
            .collect()
    }

    /// Get all downstream nodes for a given node ID
    pub fn get_downstream(&self, node_id: &str) -> Vec<&LineageNode> {
        let downstream_ids: Vec<&str> = self
            .edges
            .iter()
            .filter(|e| e.source_id == node_id)
            .map(|e| e.target_id.as_str())
            .collect();

        self.nodes
            .iter()
            .filter(|n| downstream_ids.contains(&n.id.as_str()))
            .collect()
    }

    /// Add a node to the graph (deduped by ID)
    pub fn add_node(&mut self, node: LineageNode) {
        if !self.nodes.iter().any(|n| n.id == node.id) {
            self.nodes.push(node);
        }
    }

    /// Add an edge to the graph
    pub fn add_edge(&mut self, edge: LineageEdge) {
        self.edges.push(edge);
    }

    /// Merge another graph into this one
    pub fn merge(&mut self, other: LineageGraph) {
        for node in other.nodes {
            self.add_node(node);
        }
        for edge in other.edges {
            self.add_edge(edge);
        }
    }
}

impl Default for LineageGraph {
    fn default() -> Self {
        Self::new()
    }
}
