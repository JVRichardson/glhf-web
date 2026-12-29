import { Box, Container, Divider, Stack, Typography } from '@mui/material';

export default function Footer() {
  return (
    <Box
      component="footer"
      sx={{
        mt: 8,
        py: 3.5,
        borderTop: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
      }}
    >
      <Container maxWidth="lg">
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
        >
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontWeight: 700 }}>
              Universal Collectibles Database &amp; Marketplace · Australia (AUD)
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
              Asking listings, confirmed completed sales, and estimated market values are tracked separately.
            </Typography>
          </Box>

          <Divider flexItem orientation="vertical" sx={{ display: { xs: 'none', sm: 'block' } }} />

          <Box sx={{ maxWidth: 460 }}>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
              Game metadata &amp; artwork from IGDB &amp; TheGamesDB; open reference data from Wikidata (CC0) and Wikipedia (CC BY-SA 4.0).
            </Typography>
          </Box>
        </Stack>
      </Container>
    </Box>
  );
}
