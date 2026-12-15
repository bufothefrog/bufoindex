import { ImageResponse } from 'next/og';

// Hex values are used here intentionally: ImageResponse renders outside the
// Tailwind pipeline, so semantic tokens are unavailable. The values mirror
// the Marigold tokens in app/globals.css (ink #111111, highlight #FFE45C).
export const alt = 'BufoIndex — personal-finance calculators that show their work';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '80px',
          backgroundColor: '#ffffff',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '24px',
          }}
        >
          <div
            style={{
              width: '96px',
              height: '8px',
              backgroundColor: '#FFE45C',
              border: '2px solid #111111',
            }}
          />
          <div
            style={{
              fontSize: '112px',
              fontWeight: 700,
              color: '#111111',
              letterSpacing: '-0.02em',
            }}
          >
            BufoIndex
          </div>
          <div
            style={{
              fontSize: '40px',
              color: '#111111',
            }}
          >
            Personal-finance calculators that show their work
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
