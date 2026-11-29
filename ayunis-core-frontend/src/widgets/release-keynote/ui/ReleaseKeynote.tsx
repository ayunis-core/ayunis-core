import { useEffect, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useDueReleaseKeynote } from '@/widgets/release-keynote/api/useDueReleaseKeynote';
import { useMarkKeynoteSeen } from '@/widgets/release-keynote/api/useMarkKeynoteSeen';
import { RELEASE_KEYNOTES } from '@/widgets/release-keynote/config/keynotes';
import {
  clearKeynoteReplay,
  settleKeynoteSession,
  useKeynoteSession,
} from '@/widgets/release-keynote/model/keynoteSession';
import type {
  KeynoteScene,
  ReleaseKeynote as ReleaseKeynoteModel,
} from '@/widgets/release-keynote/model/release-keynote';
import { KeynotePlayer } from './KeynotePlayer';

const APP_FIRST_MS = 1000;

/**
 * Plays the newest release keynote once, after the welcome video, and any
 * keynote asked to be replayed. It counts as seen as soon as it plays, so it
 * never plays again on its own, on no device.
 */
export function ReleaseKeynote() {
  const due = useDueReleaseKeynote();
  const { replayKey } = useKeynoteSession();
  const replay = RELEASE_KEYNOTES.find((keynote) => keynote.key === replayKey);
  const [playing, setPlaying] = useState<ReleaseKeynoteModel | null>(null);
  const [open, setOpen] = useState(false);
  const [autoPlayed, setAutoPlayed] = useState(false);
  const [appSettled, setAppSettled] = useState(false);
  const { mutate: markSeen } = useMarkKeynoteSeen();
  const navigate = useNavigate();

  // Ayunis shows itself first; the keynote comes in once the user has seen it.
  useEffect(() => {
    if (!due || appSettled) return;
    const timeout = setTimeout(() => setAppSettled(true), APP_FIRST_MS);
    return () => clearTimeout(timeout);
  }, [due, appSettled]);

  const next = replay ?? (autoPlayed || !appSettled ? undefined : due);
  if (next && (next !== playing || !open)) {
    setPlaying(next);
    setOpen(true);
    if (!replay) setAutoPlayed(true);
  }

  const playingKey = playing?.key;
  useEffect(() => {
    if (!playingKey || replayKey) return;
    settleKeynoteSession('shown');
    markSeen(playingKey);
  }, [playingKey, replayKey, markSeen]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) clearKeynoteReplay();
  };
  // The player leaves on its own pace; the route can open beneath it.
  const handleTry = (to: Extract<KeynoteScene, { type: 'finale' }>['to']) => {
    void navigate({ to });
  };

  if (!playing) return null;
  return (
    <KeynotePlayer
      key={playing.key}
      keynote={playing}
      open={open}
      onOpenChange={handleOpenChange}
      onTry={handleTry}
    />
  );
}
