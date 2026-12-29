'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  CircularProgress,
  Grid,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import BookmarkAddOutlinedIcon from '@mui/icons-material/BookmarkAddOutlined';
import BookmarkIcon from '@mui/icons-material/Bookmark';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import FavoriteIcon from '@mui/icons-material/Favorite';
import CheckIcon from '@mui/icons-material/Check';
import CollectibleImage from '@/components/common/CollectibleImage';
import { useCollection } from '@/context/CollectionProvider';
import type { ScoutCandidate } from '@/app/api/v1/scout/route';
import { CATEGORY_LABELS } from '@/utils/formatters';

interface ScoutPlanQuery {
  channel: string;
  query?: string;
  franchiseSlug?: string;
  limit: number;
  reason?: string;
}

interface ScoutResponse {
  data?: {
    provider: string;
    plan: { summary: string; queries: ScoutPlanQuery[] };
    candidates: ScoutCandidate[];
    skipped: Array<{ planned: ScoutPlanQuery; reason: string }>;
    errors: Array<{ planned: ScoutPlanQuery; message: string }>;
  };
  error?: { message?: string };
}

const EXAMPLE_PROMPTS = [
  'Classic 90s Capcom fighting games and tie-in movies',
  'Alien and Predator sci-fi horror movies and games',
  'Retro Dragon Ball Z and Evangelion games',
  'DOOM and Quake classic shooter releases',
];

export default function AiScoutPanel() {
  const { isWatchlisted, isWishlisted, toggleWatchlist, toggleWishlist } = useCollection();

  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; slug?: string } | null>(null);
  const [planSummary, setPlanSummary] = useState<string | null>(null);
  const [planQueries, setPlanQueries] = useState<ScoutPlanQuery[]>([]);
  const [candidates, setCandidates] = useState<ScoutCandidate[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const runScout = async (textToRun: string) => {
    const clean = textToRun.trim();
    if (!clean) return;

    setLoading(true);
    setErrorMsg(null);
    setFeedback(null);

    try {
      const res = await fetch('/api/v1/scout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: clean, maxQueries: 4 }),
      });

      const json = (await res.json()) as ScoutResponse;
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? 'AI Scout failed to fetch results.');
        setLoading(false);
        return;
      }

      setPlanSummary(json.data.plan.summary);
      setPlanQueries(json.data.plan.queries);
      setCandidates(json.data.candidates);
      if (json.data.candidates.length === 0) {
        setFeedback({ text: 'No matching verified items found. Try a broader franchise or title.' });
      }
    } catch {
      setErrorMsg('Network error while contacting AI Scout. Check your dev server and API keys.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void runScout(prompt);
  };

  const ensurePersisted = async (
    candidate: ScoutCandidate
  ): Promise<{ itemId: string; slug: string } | null> => {
    if (candidate.alreadyInCatalogue && candidate.existingItemId && candidate.existingSlug) {
      return { itemId: candidate.existingItemId, slug: candidate.existingSlug };
    }

    const res = await fetch('/api/v1/scout/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ record: candidate.rawRecord }),
    });

    const json = (await res.json()) as {
      data?: { itemId: string; slug: string };
      error?: { message?: string };
    };

    if (!res.ok || !json.data) {
      setErrorMsg(json.error?.message ?? `Could not save "${candidate.name}" to the catalogue.`);
      return null;
    }

    setCandidates((prev) =>
      prev.map((c) =>
        c.key === candidate.key
          ? {
              ...c,
              alreadyInCatalogue: true,
              existingItemId: json.data!.itemId,
              existingSlug: json.data!.slug,
            }
          : c
      )
    );

    return json.data;
  };

  const handleListAction = async (
    candidate: ScoutCandidate,
    targetList: 'watchlist' | 'wishlist'
  ) => {
    setBusyKey(`${candidate.key}:${targetList}`);
    setErrorMsg(null);
    setFeedback(null);

    try {
      const persisted = await ensurePersisted(candidate);
      if (!persisted) return;

      if (targetList === 'watchlist') {
        const wasListed = isWatchlisted(persisted.itemId);
        toggleWatchlist(persisted.itemId);
        setFeedback({
          text: wasListed
            ? `Removed "${candidate.name}" from your Watchlist.`
            : `Saved "${candidate.name}" and added to your Watchlist.`,
          slug: persisted.slug,
        });
      } else {
        const wasListed = isWishlisted(persisted.itemId);
        toggleWishlist(persisted.itemId);
        setFeedback({
          text: wasListed
            ? `Removed "${candidate.name}" from your Wishlist.`
            : `Saved "${candidate.name}" and added to your Wishlist.`,
          slug: persisted.slug,
        });
      }
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <Box>
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 2.5, md: 4 },
          mb: 3,
          background:
            'radial-gradient(circle at 90% 10%, rgba(56, 189, 248, 0.14), transparent 52%)',
        }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
          <AutoAwesomeIcon color="primary" />
          <Chip
            label="AI DISCOVERY SCOUT · VERIFIED SOURCES ONLY"
            size="small"
            color="primary"
            variant="outlined"
            sx={{ fontFamily: 'monospace', fontSize: '0.68rem' }}
          />
        </Stack>

        <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 800 }}>
          Find &amp; Save Collectibles With AI
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 3, maxWidth: 720 }}>
          Describe a franchise, era, or theme. Gemini plans searches across verified channels
          (<strong>IGDB</strong>, <strong>TMDB</strong>, and <strong>Wikidata</strong>)—never invented
          items or prices—so you can save discoveries straight to your <strong>Watchlist</strong> or{' '}
          <strong>Wishlist</strong>.
        </Typography>

        <Box
          component="form"
          onSubmit={handleSubmit}
          sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1.5, mb: 2 }}
        >
          <TextField
            fullWidth
            size="small"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder='e.g. "90s Capcom fighting games and Terminator movies"'
            disabled={loading}
          />
          <Button
            type="submit"
            variant="contained"
            disabled={loading || prompt.trim().length < 2}
            startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <AutoAwesomeIcon />}
            sx={{ px: 3, whiteSpace: 'nowrap' }}
          >
            {loading ? 'Scouting...' : 'Scout Items'}
          </Button>
        </Box>

        <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap', gap: 0.75, alignItems: 'center' }}>
          <Typography variant="caption" color="text.secondary">
            Try:
          </Typography>
          {EXAMPLE_PROMPTS.map((sample) => (
            <Chip
              key={sample}
              label={sample}
              size="small"
              variant="outlined"
              clickable
              disabled={loading}
              onClick={() => {
                setPrompt(sample);
                void runScout(sample);
              }}
            />
          ))}
        </Stack>
      </Paper>

      {errorMsg && (
        <Alert severity="error" variant="outlined" sx={{ mb: 3 }}>
          {errorMsg}
        </Alert>
      )}

      {feedback && (
        <Alert
          severity="success"
          variant="outlined"
          sx={{ mb: 3 }}
          action={
            feedback.slug ? (
              <Button color="inherit" size="small" component={Link} href={`/items/${feedback.slug}`}>
                Inspect
              </Button>
            ) : undefined
          }
        >
          {feedback.text}
        </Alert>
      )}

      {planSummary && (
        <Paper variant="outlined" sx={{ p: 2.5, mb: 3 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
            AI Search Plan
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
            {planSummary}
          </Typography>
          <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap', gap: 0.75 }}>
            {planQueries.map((q, idx) => (
              <Chip
                key={`${q.channel}-${idx}`}
                label={`${q.channel.toUpperCase()}: ${q.query ?? q.franchiseSlug ?? 'default'}`}
                size="small"
                color="secondary"
                variant="outlined"
                sx={{ fontFamily: 'monospace', fontSize: '0.72rem' }}
              />
            ))}
          </Stack>
        </Paper>
      )}

      {candidates.length > 0 && (
        <Grid container spacing={3}>
          {candidates.map((candidate) => {
            const watchlisted = Boolean(
              candidate.existingItemId && isWatchlisted(candidate.existingItemId)
            );
            const wishlisted = Boolean(
              candidate.existingItemId && isWishlisted(candidate.existingItemId)
            );
            const watchBusy = busyKey === `${candidate.key}:watchlist`;
            const wishBusy = busyKey === `${candidate.key}:wishlist`;

            return (
              <Grid key={candidate.key} size={{ xs: 12, sm: 6, md: 4 }}>
                <Card
                  variant="outlined"
                  sx={{ height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
                >
                  <CollectibleImage
                    src={candidate.imageUrl}
                    fallbackSrc={candidate.fallbackImageUrl}
                    alt={candidate.name}
                    aspectRatio={{ xs: '4 / 3', sm: '16 / 10', md: '4 / 3' }}
                    fit="contain"
                  />

                  <CardContent sx={{ flexGrow: 1 }}>
                    <Stack direction="row" spacing={0.5} sx={{ mb: 1, flexWrap: 'wrap', gap: 0.5 }}>
                      <Chip
                        label={candidate.sourceName}
                        size="small"
                        color="primary"
                        variant="outlined"
                      />
                      <Chip
                        label={CATEGORY_LABELS[candidate.category]}
                        size="small"
                        variant="outlined"
                      />
                      <Chip label={candidate.releaseYear} size="small" sx={{ fontFamily: 'monospace' }} />
                      {candidate.alreadyInCatalogue && (
                        <Chip
                          icon={<CheckIcon />}
                          label="In Catalogue"
                          size="small"
                          color="success"
                          variant="outlined"
                        />
                      )}
                    </Stack>

                    <Typography variant="h6" component="h2" sx={{ fontSize: '1.02rem', fontWeight: 700, mb: 0.5 }}>
                      {candidate.name}
                    </Typography>

                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                      {candidate.manufacturerName}
                      {candidate.franchiseName ? ` · ${candidate.franchiseName}` : ''}
                    </Typography>

                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{
                        display: '-webkit-box',
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {candidate.description || 'Verified reference record ready to track.'}
                    </Typography>
                  </CardContent>

                  <CardActions sx={{ px: 2, pb: 2, pt: 0, flexWrap: 'wrap', gap: 1 }}>
                    <Button
                      size="small"
                      variant={watchlisted ? 'contained' : 'outlined'}
                      color="secondary"
                      disabled={Boolean(busyKey)}
                      startIcon={
                        watchBusy ? (
                          <CircularProgress size={14} color="inherit" />
                        ) : watchlisted ? (
                          <BookmarkIcon />
                        ) : (
                          <BookmarkAddOutlinedIcon />
                        )
                      }
                      onClick={() => void handleListAction(candidate, 'watchlist')}
                    >
                      {watchlisted ? 'Watchlisted' : 'Watchlist'}
                    </Button>

                    <Button
                      size="small"
                      variant={wishlisted ? 'contained' : 'outlined'}
                      color="primary"
                      disabled={Boolean(busyKey)}
                      startIcon={
                        wishBusy ? (
                          <CircularProgress size={14} color="inherit" />
                        ) : wishlisted ? (
                          <FavoriteIcon />
                        ) : (
                          <FavoriteBorderIcon />
                        )
                      }
                      onClick={() => void handleListAction(candidate, 'wishlist')}
                    >
                      {wishlisted ? 'Wishlisted' : 'Wishlist'}
                    </Button>

                    {candidate.existingSlug && (
                      <Button
                        size="small"
                        component={Link}
                        href={`/items/${candidate.existingSlug}`}
                        sx={{ ml: 'auto' }}
                      >
                        Inspect →
                      </Button>
                    )}
                  </CardActions>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}
    </Box>
  );
}
