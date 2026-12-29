import type { Metadata } from 'next';
import { Suspense, type ReactNode } from 'react';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v15-appRouter';
import Box from '@mui/material/Box';
import CollectorThemeProvider from '@/theme/CollectorThemeProvider';
import CollectionProvider from '@/context/CollectionProvider';
import Navbar from '@/components/layout/Navbar';
import CommandPalette from '@/components/navigation/CommandPalette';
import { collectiblesRepository } from '@/data/repositories/collectiblesRepository';

export const metadata: Metadata = {
  title: 'Universal Collectibles Database & Marketplace (AU)',
  description: 'Discover, research, and compare collectibles across games, movies, toys, and hardware.',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [items, franchises] = await Promise.all([
    collectiblesRepository.getAllItems(),
    collectiblesRepository.getAllFranchises(),
  ]);

  return (
    <html lang="en-AU" suppressHydrationWarning>
      <body>
        <AppRouterCacheProvider>
          <CollectorThemeProvider>
            <CollectionProvider>
              <Suspense fallback={<Box sx={{ height: 64, borderBottom: '1px solid', borderColor: 'divider' }} />}>
                <Navbar />
              </Suspense>
              <CommandPalette items={items} franchises={franchises} />
              <Box component="main" sx={{ py: 4 }}>
                {children}
              </Box>
            </CollectionProvider>
          </CollectorThemeProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
