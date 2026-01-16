//! API routes and handlers
//!
//! Provides REST API endpoints for the data catalog.

pub mod handlers;
pub mod routes;

pub use routes::create_router;
