import React from 'react';
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';

// Legacy Pages
import LineagePage from './pages/LineagePage';
import ModelDetailsPage from "./pages/ModelDetailsPage";
import ModelSearchPage from "./pages/ModelSearchPage";

// New Multi-Platform Pages
import AssetBrowserPage from './pages/AssetBrowserPage';
import CrossPlatformLineagePage from './pages/CrossPlatformLineagePage';
import ConnectorManagementPage from './pages/ConnectorManagementPage';

function App() {
  return (
    <Router>
      <div>
        {/* Page routing */}
        <Routes>
          {/* Default route - redirect to Assets */}
          <Route path="/" element={<Navigate to="/assets" replace />} />

          {/* Multi-Platform Pages */}
          <Route path="/assets" element={<AssetBrowserPage />} />
          <Route path="/assets/:assetId" element={<ModelDetailsPage />} />
          <Route path="/cross-platform-lineage" element={<CrossPlatformLineagePage />} />
          <Route path="/connectors" element={<ConnectorManagementPage />} />

          {/* Legacy dbt-focused Pages */}
          <Route path="/lineage" element={<LineagePage />} />
          <Route path="/model-search" element={<ModelSearchPage />} />
          <Route path="/model-details/:modelName" element={<ModelDetailsPage />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
