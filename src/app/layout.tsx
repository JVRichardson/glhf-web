import type { Metadata } from 'next';
import { Suspense, type ReactNode } from 'react';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v15-appRouter';
import Box from '@mui/material/Box';
import CollectorThemeProvider from '@/theme/CollectorThemeProvider';
import CollectionProvider from '@/context/CollectionProvider';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import CommandPalette from '@/components/navigation/CommandPalette';

export const metadata: Metadata = {
  title: 'Universal Collectibles Database & Marketplace (AU)',
  description: 'Discover, research, and compare collectibles across games, movies, toys, and hardware.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-AU" suppressHydrationWarning>
      <body>
        <AppRouterCacheProvider>
          <CollectorThemeProvider>
            <CollectionProvider>
              <Suspense fallback={<Box sx={{ height: 64, borderBottom: '1px solid', borderColor: 'divider' }} />}>
                <Navbar />
              </Suspense>
              <CommandPalette />
              <Box component="main" sx={{ py: 4 }}>
                {children}
              </Box>
              <Footer />
            </CollectionProvider>
          </CollectorThemeProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
