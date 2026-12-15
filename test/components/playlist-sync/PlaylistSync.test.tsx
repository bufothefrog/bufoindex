/** Playlist Sync: the about page's headings and its one link. */

import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import PlaylistSyncPage, { metadata } from '@/app/(site)/playlist-sync/page';

describe('Playlist Sync page', () => {
  it('has its heading, the first line in bold and the privacy link', () => {
    render(<PlaylistSyncPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Playlist Sync' })).toBeTruthy();
    expect(screen.getByText('A personal tool, not a public service.').className).toContain('font-bold');
    expect(screen.getByRole('link', { name: 'Privacy policy' }).getAttribute('href')).toBe('/playlist-sync/privacy');
  });

  it('stays out of search results', () => {
    expect(metadata.robots).toEqual({ index: false });
  });
});
