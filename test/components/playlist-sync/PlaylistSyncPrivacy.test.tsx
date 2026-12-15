/** Playlist Sync privacy policy: its headings and links. */

import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import PrivacyPage, { metadata } from '@/app/(site)/playlist-sync/privacy/page';

describe('Playlist Sync privacy page', () => {
  it('has the page heading and the four section headings in order', () => {
    render(<PrivacyPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Playlist Sync privacy policy' })).toBeTruthy();
    expect(screen.getByText('Last updated 2026-11-22')).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'What it accesses',
      'What it stores',
      'Google user data',
      'Removing access',
    ]);
  });

  it('links to the Google policy and back to the about page', () => {
    render(<PrivacyPage />);
    expect(screen.getByRole('link', { name: 'Google API Services User Data Policy' }).getAttribute('href')).toBe(
      'https://developers.google.com/terms/api-services-user-data-policy'
    );
    expect(screen.getByRole('link', { name: 'About Playlist Sync' }).getAttribute('href')).toBe('/playlist-sync');
  });

  it('stays out of search results', () => {
    expect(metadata.robots).toEqual({ index: false });
  });
});
