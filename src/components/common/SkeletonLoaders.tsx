import { Grid, Card, CardContent, Skeleton, Stack, Paper, Box } from '@mui/material';

export function CatalogueGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <Grid container spacing={3}>
      {Array.from({ length: count }).map((_, index) => (
        <Grid key={index} size={{ xs: 12, sm: 6, md: 4 }}>
          <Card variant="outlined" sx={{ height: '100%', overflow: 'hidden' }}>
            <Box sx={{ px: 2.5, py: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
              <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <Skeleton variant="text" width={110} height={22} />
                <Skeleton variant="rounded" width={48} height={22} />
              </Stack>
            </Box>
            <CardContent>
              <Skeleton variant="rounded" width={85} height={22} sx={{ mb: 1.5 }} />
              <Skeleton variant="text" width="88%" height={28} />
              <Skeleton variant="text" width="60%" height={24} sx={{ mb: 1.5 }} />
              <Skeleton variant="text" width="100%" height={18} />
              <Skeleton variant="text" width="92%" height={18} />
              <Skeleton variant="text" width="70%" height={18} sx={{ mb: 2 }} />
              <Skeleton variant="rounded" width="100%" height={34} />
            </CardContent>
          </Card>
        </Grid>
      ))}
    </Grid>
  );
}

export function DetailHeaderSkeleton() {
  return (
    <Box>
      <Paper variant="outlined" sx={{ p: 4, mb: 4 }}>
        <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
          <Skeleton variant="rounded" width={100} height={24} />
          <Skeleton variant="rounded" width={120} height={24} />
          <Skeleton variant="rounded" width={90} height={24} />
        </Stack>
        <Skeleton variant="text" width="55%" height={44} sx={{ mb: 1 }} />
        <Skeleton variant="text" width="85%" height={22} />
        <Skeleton variant="text" width="70%" height={22} sx={{ mb: 3 }} />
        <Stack direction="row" spacing={1}>
          <Skeleton variant="rounded" width={130} height={26} />
          <Skeleton variant="rounded" width={110} height={26} />
        </Stack>
      </Paper>
      <CatalogueGridSkeleton count={3} />
    </Box>
  );
}
