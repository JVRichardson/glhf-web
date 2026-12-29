'use client';

import { useRouter } from 'next/navigation';
import { Paper, Typography, Stack, Chip, Box, useTheme } from '@mui/material';
import HubOutlinedIcon from '@mui/icons-material/HubOutlined';
import type { CollectibleItem, Franchise } from '@/types/collectibles';
import { CATEGORY_LABELS } from '@/utils/formatters';

interface FranchiseNodeGraphProps {
  franchise: Franchise;
  relatedFranchises: Franchise[];
  items: CollectibleItem[];
}

export default function FranchiseNodeGraph({
  franchise,
  relatedFranchises,
  items,
}: FranchiseNodeGraphProps) {
  const router = useRouter();
  const theme = useTheme();

  const width = 760;
  const height = 270;
  const cx = width / 2;
  const cy = height / 2;

  const satelliteNodes = [
    ...relatedFranchises.map((f) => ({
      id: f.id,
      label: f.name,
      sublabel: 'Connected Universe',
      href: `/franchises/${f.slug}`,
      isFranchise: true,
    })),
    ...items.slice(0, 6).map((item) => ({
      id: item.id,
      label: item.name.length > 26 ? `${item.name.slice(0, 24)}…` : item.name,
      sublabel: CATEGORY_LABELS[item.category],
      href: `/items/${item.slug}`,
      isFranchise: false,
    })),
  ];

  const positioned = satelliteNodes.map((node, index) => {
    const angle = (index / Math.max(satelliteNodes.length, 1)) * Math.PI * 2 - Math.PI / 2;
    const rx = 265;
    const ry = 95;
    return {
      ...node,
      x: cx + Math.cos(angle) * rx,
      y: cy + Math.sin(angle) * ry,
    };
  });

  return (
    <Paper variant="outlined" sx={{ p: 3, mb: 4, overflow: 'hidden' }}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <HubOutlinedIcon color="primary" fontSize="small" />
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Cross-Category Universe Topology
          </Typography>
        </Stack>
        <Chip label="Click any node to traverse" size="small" variant="outlined" sx={{ fontFamily: 'monospace', fontSize: '0.7rem' }} />
      </Stack>

      <Box
        component="svg"
        viewBox={`0 0 ${width} ${height}`}
        sx={{
          width: '100%',
          height: 'auto',
          maxHeight: 280,
          bgcolor: 'rgba(0, 0, 0, 0.25)',
          borderRadius: 2,
          border: '1px solid',
          borderColor: 'divider',
        }}
      >
        {/* Connecting Telemetry Edges */}
        {positioned.map((node) => (
          <line
            key={`edge-${node.id}`}
            x1={cx}
            y1={cy}
            x2={node.x}
            y2={node.y}
            stroke={node.isFranchise ? theme.palette.secondary.main : theme.palette.primary.main}
            strokeOpacity={0.35}
            strokeWidth={1.5}
            strokeDasharray={node.isFranchise ? '4 3' : undefined}
          />
        ))}

        {/* Satellite Nodes */}
        {positioned.map((node) => (
          <g
            key={node.id}
            style={{ cursor: 'pointer' }}
            onClick={() => router.push(node.href)}
          >
            <rect
              x={node.x - 86}
              y={node.y - 20}
              width={172}
              height={40}
              rx={8}
              fill={theme.palette.background.paper}
              stroke={node.isFranchise ? theme.palette.secondary.main : theme.palette.primary.main}
              strokeWidth={1.25}
            />
            <text
              x={node.x}
              y={node.y - 3}
              textAnchor="middle"
              fill={theme.palette.text.primary}
              fontSize="10.5"
              fontWeight="700"
            >
              {node.label}
            </text>
            <text
              x={node.x}
              y={node.y + 11}
              textAnchor="middle"
              fill={node.isFranchise ? theme.palette.secondary.main : theme.palette.text.secondary}
              fontSize="9"
            >
              {node.sublabel}
            </text>
          </g>
        ))}

        {/* Central Franchise Hub Node */}
        <g>
          <rect
            x={cx - 95}
            y={cy - 24}
            width={190}
            height={48}
            rx={12}
            fill={theme.palette.primary.main}
          />
          <text
            x={cx}
            y={cy + 4}
            textAnchor="middle"
            fill={theme.palette.primary.contrastText}
            fontSize="12.5"
            fontWeight="800"
          >
            {franchise.name}
          </text>
        </g>
      </Box>
    </Paper>
  );
}
