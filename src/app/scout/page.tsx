import { Suspense } from 'react';
import { Container } from '@mui/material';
import AiScoutPanel from '@/components/scout/AiScoutPanel';
import { DetailHeaderSkeleton } from '@/components/common/SkeletonLoaders';

export default function ScoutPage() {
  return (
    <Container maxWidth="lg">
      <Suspense fallback={<DetailHeaderSkeleton />}>
        <AiScoutPanel />
      </Suspense>
    </Container>
  );
}
