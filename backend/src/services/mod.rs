//! Service layer for the Data Catalog
//!
//! This module contains business logic that orchestrates connectors
//! and provides unified access to catalog data.

pub mod catalog;
pub mod lineage;

pub use catalog::CatalogService;
pub use lineage::LineageService;
