//! Domain models for the Data Catalog
//!
//! This module defines the core data structures that represent assets
//! across the entire data ecosystem - from upstream sources through
//! transformations to downstream exposures.

pub mod asset;
pub mod lineage;
pub mod connector;

pub use asset::*;
pub use lineage::*;
pub use connector::*;
