//! Lineage Service
//!
//! Provides lineage graph computation and traversal across all data assets.

use std::collections::{HashMap, HashSet, VecDeque};

use crate::domain::{
    AssetLayer, DataAsset, LineageDirection, LineageEdge, LineageGraph, LineageMetadata,
    LineageNode,
};
use crate::error::{CatalogError, Result};
use crate::services::CatalogService;

/// Service for computing and traversing lineage graphs
pub struct LineageService<'a> {
    catalog: &'a CatalogService,
}

impl<'a> LineageService<'a> {
    pub fn new(catalog: &'a CatalogService) -> Self {
        Self { catalog }
    }

    /// Build a complete lineage graph for all assets
    pub async fn build_full_graph(&self) -> Result<LineageGraph> {
        let assets = self.catalog.get_all_assets().await;
        let edges = self.catalog.get_all_edges().await;

        let nodes: Vec<LineageNode> = assets.iter().map(Self::asset_to_node).collect();

        Ok(LineageGraph {
            nodes,
            edges,
            metadata: Some(LineageMetadata {
                generated_at: chrono::Utc::now(),
                root_node: None,
                direction: None,
                max_depth: None,
            }),
        })
    }

    /// Get lineage graph for a specific asset
    pub async fn get_asset_lineage(
        &self,
        asset_id: &str,
        direction: LineageDirection,
        max_depth: Option<u32>,
    ) -> Result<LineageGraph> {
        let assets = self.catalog.get_all_assets().await;
        let all_edges = self.catalog.get_all_edges().await;

        // Build adjacency lists
        let mut upstream: HashMap<&str, Vec<&LineageEdge>> = HashMap::new();
        let mut downstream: HashMap<&str, Vec<&LineageEdge>> = HashMap::new();

        for edge in &all_edges {
            upstream
                .entry(edge.target_id.as_str())
                .or_default()
                .push(edge);
            downstream
                .entry(edge.source_id.as_str())
                .or_default()
                .push(edge);
        }

        // BFS traversal
        let mut visited: HashSet<String> = HashSet::new();
        let mut result_nodes: Vec<LineageNode> = Vec::new();
        let mut result_edges: Vec<LineageEdge> = Vec::new();
        let mut queue: VecDeque<(String, u32)> = VecDeque::new();

        queue.push_back((asset_id.to_string(), 0));

        while let Some((current_id, depth)) = queue.pop_front() {
            if visited.contains(&current_id) {
                continue;
            }

            if let Some(max_d) = max_depth {
                if depth > max_d {
                    continue;
                }
            }

            visited.insert(current_id.clone());

            // Add node
            if let Some(asset) = assets.iter().find(|a| a.id == current_id) {
                result_nodes.push(Self::asset_to_node(asset));
            }

            // Traverse based on direction
            match direction {
                LineageDirection::Upstream | LineageDirection::Both => {
                    if let Some(edges) = upstream.get(current_id.as_str()) {
                        for edge in edges {
                            if !visited.contains(&edge.source_id) {
                                queue.push_back((edge.source_id.clone(), depth + 1));
                                result_edges.push((*edge).clone());
                            }
                        }
                    }
                }
                _ => {}
            }

            match direction {
                LineageDirection::Downstream | LineageDirection::Both => {
                    if let Some(edges) = downstream.get(current_id.as_str()) {
                        for edge in edges {
                            if !visited.contains(&edge.target_id) {
                                queue.push_back((edge.target_id.clone(), depth + 1));
                                result_edges.push((*edge).clone());
                            }
                        }
                    }
                }
                _ => {}
            }
        }

        Ok(LineageGraph {
            nodes: result_nodes,
            edges: result_edges,
            metadata: Some(LineageMetadata {
                generated_at: chrono::Utc::now(),
                root_node: Some(asset_id.to_string()),
                direction: Some(direction),
                max_depth,
            }),
        })
    }

    /// Get lineage between two specific assets
    pub async fn get_path_lineage(
        &self,
        start_id: &str,
        end_id: &str,
    ) -> Result<LineageGraph> {
        let assets = self.catalog.get_all_assets().await;
        let all_edges = self.catalog.get_all_edges().await;

        // Build adjacency list for downstream traversal
        let mut downstream: HashMap<&str, Vec<&LineageEdge>> = HashMap::new();
        for edge in &all_edges {
            downstream
                .entry(edge.source_id.as_str())
                .or_default()
                .push(edge);
        }

        // BFS to find path from start to end
        let mut visited: HashSet<String> = HashSet::new();
        let mut parent: HashMap<String, (String, LineageEdge)> = HashMap::new();
        let mut queue: VecDeque<String> = VecDeque::new();

        queue.push_back(start_id.to_string());
        visited.insert(start_id.to_string());

        let mut found = false;

        while let Some(current_id) = queue.pop_front() {
            if current_id == end_id {
                found = true;
                break;
            }

            if let Some(edges) = downstream.get(current_id.as_str()) {
                for edge in edges {
                    if !visited.contains(&edge.target_id) {
                        visited.insert(edge.target_id.clone());
                        parent.insert(
                            edge.target_id.clone(),
                            (current_id.clone(), (*edge).clone()),
                        );
                        queue.push_back(edge.target_id.clone());
                    }
                }
            }
        }

        if !found {
            return Err(CatalogError::NotFound(format!(
                "No path found between {} and {}",
                start_id, end_id
            )));
        }

        // Reconstruct path
        let mut path_nodes: Vec<LineageNode> = Vec::new();
        let mut path_edges: Vec<LineageEdge> = Vec::new();
        let mut current = end_id.to_string();

        while current != start_id {
            if let Some(asset) = assets.iter().find(|a| a.id == current) {
                path_nodes.push(Self::asset_to_node(asset));
            }

            if let Some((prev, edge)) = parent.get(&current) {
                path_edges.push(edge.clone());
                current = prev.clone();
            } else {
                break;
            }
        }

        // Add start node
        if let Some(asset) = assets.iter().find(|a| a.id == start_id) {
            path_nodes.push(Self::asset_to_node(asset));
        }

        path_nodes.reverse();
        path_edges.reverse();

        Ok(LineageGraph {
            nodes: path_nodes,
            edges: path_edges,
            metadata: Some(LineageMetadata {
                generated_at: chrono::Utc::now(),
                root_node: Some(start_id.to_string()),
                direction: Some(LineageDirection::Downstream),
                max_depth: None,
            }),
        })
    }

    /// Get all root nodes (nodes with no upstream dependencies)
    pub async fn get_root_nodes(&self) -> Vec<LineageNode> {
        let assets = self.catalog.get_all_assets().await;
        let edges = self.catalog.get_all_edges().await;

        let targets: HashSet<&str> = edges.iter().map(|e| e.target_id.as_str()).collect();

        assets
            .iter()
            .filter(|a| !targets.contains(a.id.as_str()))
            .map(Self::asset_to_node)
            .collect()
    }

    /// Get all leaf nodes (nodes with no downstream dependents)
    pub async fn get_leaf_nodes(&self) -> Vec<LineageNode> {
        let assets = self.catalog.get_all_assets().await;
        let edges = self.catalog.get_all_edges().await;

        let sources: HashSet<&str> = edges.iter().map(|e| e.source_id.as_str()).collect();

        assets
            .iter()
            .filter(|a| !sources.contains(a.id.as_str()))
            .map(Self::asset_to_node)
            .collect()
    }

    /// Get impact analysis - all downstream assets affected by a change
    pub async fn get_impact(&self, asset_id: &str) -> Result<LineageGraph> {
        self.get_asset_lineage(asset_id, LineageDirection::Downstream, None)
            .await
    }

    /// Get dependency analysis - all upstream assets this depends on
    pub async fn get_dependencies(&self, asset_id: &str) -> Result<LineageGraph> {
        self.get_asset_lineage(asset_id, LineageDirection::Upstream, None)
            .await
    }

    /// Convert DataAsset to lightweight LineageNode
    fn asset_to_node(asset: &DataAsset) -> LineageNode {
        LineageNode {
            id: asset.id.clone(),
            name: asset.name.clone(),
            layer: asset.layer.clone(),
            asset_type: asset.asset_type.clone(),
            platform: asset.platform.clone(),
            materialization: asset.materialization.as_ref().map(|m| format!("{:?}", m)),
            qualified_name: asset.qualified_name.clone(),
            description: asset.description.clone(),
            tags: asset.tags.clone(),
        }
    }
}
