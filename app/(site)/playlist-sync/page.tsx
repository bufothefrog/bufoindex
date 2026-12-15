import type { Metadata } from 'next';
import { PillLink } from '@/components/flow/parts';

export const metadata: Metadata = {
  title: 'Playlist Sync',
  description:
    'A personal tool that keeps the owner’s YouTube playlists in step with one of their Spotify playlists.',
  robots: { index: false },
};

export default function PlaylistSyncPage() {
  return (
    <>
      <h1 className="text-title-sm font-bold tracking-[-0.03em] sm:text-title">Playlist Sync</h1>
      <div className="mt-5.5 max-w-160 space-y-4 text-step leading-relaxed text-foreground">
        <p className="font-bold">A personal tool, not a public service.</p>
        <p>
          Playlist Sync keeps a set of YouTube playlists in step with a Spotify playlist. It reads
          the song list from one Spotify playlist and adds a matching official video for each new
          song to the owner&apos;s own YouTube playlists, about once a week.
        </p>
        <p>
          It is run only by the owner of this site, for their own Spotify and YouTube accounts.
          Nobody else can sign in to it or use it.
        </p>
        <p>
          <PillLink href="/playlist-sync/privacy" className="text-foreground">Privacy policy</PillLink>
        </p>
      </div>
    </>
  );
}
