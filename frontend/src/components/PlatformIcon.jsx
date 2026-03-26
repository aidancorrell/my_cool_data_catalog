// src/components/PlatformIcon.jsx
// Platform icons and badges for multi-platform support

import React from 'react';
import {
  FaDatabase,
  FaSnowflake,
  FaGoogle,
  FaAws,
  FaChartBar,
  FaChartPie,
  FaCubes,
  FaCloud,
  FaServer,
  FaTable,
  FaEye,
  FaLayerGroup,
} from 'react-icons/fa';
import {
  SiDbt,
  SiPostgresql,
  SiMysql,
  SiApachespark,
  SiTableau,
  SiLooker,
  SiMetabase,
  SiApacheairflow,
  SiApachekafka,
} from 'react-icons/si';

// Platform configurations with colors and icons
export const platformConfig = {
  // Databases / Warehouses
  postgres: {
    name: 'PostgreSQL',
    icon: SiPostgresql,
    color: '#336791',
    bgColor: 'rgba(51, 103, 145, 0.15)',
  },
  mysql: {
    name: 'MySQL',
    icon: SiMysql,
    color: '#4479A1',
    bgColor: 'rgba(68, 121, 161, 0.15)',
  },
  snowflake: {
    name: 'Snowflake',
    icon: FaSnowflake,
    color: '#29B5E8',
    bgColor: 'rgba(41, 181, 232, 0.15)',
  },
  bigquery: {
    name: 'BigQuery',
    icon: FaGoogle,
    color: '#4285F4',
    bgColor: 'rgba(66, 133, 244, 0.15)',
  },
  redshift: {
    name: 'Redshift',
    icon: FaAws,
    color: '#E47911',
    bgColor: 'rgba(228, 121, 17, 0.15)',
  },
  databricks: {
    name: 'Databricks',
    icon: FaCubes,
    color: '#FF3621',
    bgColor: 'rgba(255, 54, 33, 0.15)',
  },
  duckdb: {
    name: 'DuckDB',
    icon: FaDatabase,
    color: '#FFC107',
    bgColor: 'rgba(255, 193, 7, 0.15)',
  },

  // Data Lakes
  s3: {
    name: 'S3',
    icon: FaAws,
    color: '#FF9900',
    bgColor: 'rgba(255, 153, 0, 0.15)',
  },
  gcs: {
    name: 'GCS',
    icon: FaGoogle,
    color: '#4285F4',
    bgColor: 'rgba(66, 133, 244, 0.15)',
  },
  delta: {
    name: 'Delta Lake',
    icon: FaLayerGroup,
    color: '#00ADD8',
    bgColor: 'rgba(0, 173, 216, 0.15)',
  },
  iceberg: {
    name: 'Iceberg',
    icon: FaLayerGroup,
    color: '#1E90FF',
    bgColor: 'rgba(30, 144, 255, 0.15)',
  },

  // Streaming
  kafka: {
    name: 'Kafka',
    icon: SiApachekafka,
    color: '#231F20',
    bgColor: 'rgba(35, 31, 32, 0.15)',
  },

  // Transformation Tools
  dbt: {
    name: 'dbt',
    icon: SiDbt,
    color: '#FF694B',
    bgColor: 'rgba(255, 105, 75, 0.15)',
  },
  dataform: {
    name: 'Dataform',
    icon: FaGoogle,
    color: '#4285F4',
    bgColor: 'rgba(66, 133, 244, 0.15)',
  },
  sqlmesh: {
    name: 'SQLMesh',
    icon: FaCubes,
    color: '#7C3AED',
    bgColor: 'rgba(124, 58, 237, 0.15)',
  },
  spark: {
    name: 'Spark',
    icon: SiApachespark,
    color: '#E25A1C',
    bgColor: 'rgba(226, 90, 28, 0.15)',
  },
  airflow: {
    name: 'Airflow',
    icon: SiApacheairflow,
    color: '#017CEE',
    bgColor: 'rgba(1, 124, 238, 0.15)',
  },

  // BI / Visualization
  tableau: {
    name: 'Tableau',
    icon: SiTableau,
    color: '#E97627',
    bgColor: 'rgba(233, 118, 39, 0.15)',
  },
  looker: {
    name: 'Looker',
    icon: SiLooker,
    color: '#4285F4',
    bgColor: 'rgba(66, 133, 244, 0.15)',
  },
  powerbi: {
    name: 'Power BI',
    icon: FaChartBar,
    color: '#F2C811',
    bgColor: 'rgba(242, 200, 17, 0.15)',
  },
  metabase: {
    name: 'Metabase',
    icon: SiMetabase,
    color: '#509EE3',
    bgColor: 'rgba(80, 158, 227, 0.15)',
  },
  mode: {
    name: 'Mode',
    icon: FaChartPie,
    color: '#6B46C1',
    bgColor: 'rgba(107, 70, 193, 0.15)',
  },
  sigma: {
    name: 'Sigma',
    icon: FaChartBar,
    color: '#00D4AA',
    bgColor: 'rgba(0, 212, 170, 0.15)',
  },
  coefficient: {
    name: 'Coefficient',
    icon: FaTable,
    color: '#10B981',
    bgColor: 'rgba(16, 185, 129, 0.15)',
  },
  hex: {
    name: 'Hex',
    icon: FaCubes,
    color: '#FF6B6B',
    bgColor: 'rgba(255, 107, 107, 0.15)',
  },

  // Default
  custom: {
    name: 'Custom',
    icon: FaCloud,
    color: '#71717A',
    bgColor: 'rgba(113, 113, 122, 0.15)',
  },
  unknown: {
    name: 'Unknown',
    icon: FaServer,
    color: '#71717A',
    bgColor: 'rgba(113, 113, 122, 0.15)',
  },
};

// Get platform config with fallback
export const getPlatformConfig = (platform) => {
  const key = platform?.toLowerCase?.() || 'unknown';
  return platformConfig[key] || platformConfig.unknown;
};

// Platform Icon Component
export const PlatformIcon = ({ platform, size = 16, showLabel = false, className = '' }) => {
  const config = getPlatformConfig(platform);
  const Icon = config.icon;

  return (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      <div
        className="flex items-center justify-center rounded-md"
        style={{
          width: size + 8,
          height: size + 8,
          background: config.bgColor,
          color: config.color,
        }}
      >
        <Icon size={size} />
      </div>
      {showLabel && (
        <span
          className="text-sm font-medium"
          style={{ color: config.color }}
        >
          {config.name}
        </span>
      )}
    </div>
  );
};

// Platform Badge Component
export const PlatformBadge = ({ platform, size = 'sm' }) => {
  const config = getPlatformConfig(platform);
  const Icon = config.icon;

  const sizes = {
    xs: { icon: 10, padding: 'px-1.5 py-0.5', text: 'text-xs' },
    sm: { icon: 12, padding: 'px-2 py-1', text: 'text-xs' },
    md: { icon: 14, padding: 'px-2.5 py-1', text: 'text-sm' },
  };

  const s = sizes[size] || sizes.sm;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ${s.padding} ${s.text}`}
      style={{
        background: config.bgColor,
        color: config.color,
      }}
    >
      <Icon size={s.icon} />
      {config.name}
    </span>
  );
};

export default PlatformIcon;
