import type { Metadata } from 'next';
import { PillLink } from '@/components/flow/parts';

export const metadata: Metadata = {
  title: 'Playlist Sync privacy policy',
  description: 'What data Playlist Sync accesses, why, and where it is kept.',
  robots: { index: false },
};

const INLINE_LINK = 'underline decoration-ink underline-offset-2';

export default function PlaylistSyncPrivacyPage() {
  return (
    <>
      <h1 className="text-title-sm font-bold tracking-[-0.03em] sm:text-title">Playlist Sync privacy policy</h1>
      <div className="mt-5.5 max-w-160 space-y-4 text-step leading-relaxed text-foreground">
        <p>Last updated 2026-11-22</p>
        <p>
          Playlist Sync is a personal tool used only by the owner of this site, for their own
          accounts. It has no other users.
        </p>
        <h2 className="pt-2 font-bold">What it accesses</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>YouTube:</strong> permission to manage the owner&apos;s YouTube playlists, used
            only to read those playlists, add videos to them and create new ones. It does not
            upload, delete or edit videos, comments or channel settings.
          </li>
          <li>
            <strong>Spotify:</strong> read-only access to the owner&apos;s playlists, used only to
            read the song list of the playlist being synced.
          </li>
        </ul>
        <h2 className="pt-2 font-bold">What it stores</h2>
        <p>
          Sign-in tokens are kept as private settings in the owner&apos;s own cloud environment. A
          record of which video was added for which song is kept in the owner&apos;s private code
          repository. Nothing is sold, shared, used for advertising, or sent to any other party.
        </p>
        <h2 className="pt-2 font-bold">Google user data</h2>
        <p>
          Playlist Sync&apos;s use of information received from Google APIs adheres to the{' '}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            className={INLINE_LINK}
          >
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements.
        </p>
        <h2 className="pt-2 font-bold">Removing access</h2>
        <p>
          Access can be revoked at any time from the Google account permissions page or the Spotify
          account apps page. Revoking it stops the tool immediately.
        </p>
        <p>
          <PillLink href="/playlist-sync" className="text-foreground">About Playlist Sync</PillLink>
        </p>
      </div>
    </>
  );
}
