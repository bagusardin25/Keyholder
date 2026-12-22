import { ImageResponse } from 'next/og';
import { FIXTURE_ANSWERS } from '@/data/fixture-answers';
import { FIXTURES } from '@/data/fixtures';
import { CONTRACT_ID_RE, shortId } from '@/lib/format';
import { isNetwork } from '@/lib/inspect';
import { knownVerdict } from '@/lib/names';
import type { Verdict } from '@/lib/verdict';

/** The picture that chats and social sites show for a shared contract link: its answer, in its colour. */
export const alt = 'Who can rewrite this contract, as Keyholder answers it';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const NIGHT = '#0d0c22';
const BAND = {
  hot: { background: '#fdda24', color: NIGHT },
  mid: { background: '#ffffff', color: NIGHT },
  off: { background: NIGHT, color: '#ffffff' },
  blue: { background: '#1c19d6', color: '#ffffff' },
};

const KEYHOLE =
  'M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24Zm0 5.6a3.7 3.7 0 0 1 1.75 6.96L15.2 18.6H8.8l1.45-6.04A3.7 3.7 0 0 1 12 5.6Z';
const SQUARE_KEYHOLE =
  'M4 0h16a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V4a4 4 0 0 1 4-4Zm8 5.6a3.7 3.7 0 0 0-1.75 6.96L8.8 18.6h6.4l-1.45-6.04A3.7 3.7 0 0 0 12 5.6Z';

type Answer = Pick<Verdict, 'sentence' | 'signs'> & { tone: keyof typeof BAND };

/** Only what is on record: a site that asks for a picture does not wait for a live read. */
function answerFor(network: string, id: string): Answer {
  const known = isNetwork(network) ? knownVerdict(network, id)?.verdict : undefined;
  if (known) return known;
  const demo = FIXTURES.find((f) => network === 'testnet' && f.contractId === id);
  const answer = demo && FIXTURE_ANSWERS[demo.name];
  return (
    answer ?? { tone: 'blue', sentence: 'Who holds the key?', signs: { kind: 'keys', required: 1, total: 1 } }
  );
}

/** Google Fonts sends only the letters that are asked for. Without it, the picture has a plain font. */
async function font(family: string, weight: 500 | 600, text: string) {
  try {
    const css = await fetch(
      `https://fonts.googleapis.com/css2?family=${family}:wght@${weight}&text=${encodeURIComponent(text)}`,
      { cache: 'force-cache' },
    ).then((r) => r.text());
    const url = /src: url\((\S+)\) format\('(?:truetype|opentype)'\)/.exec(css)?.[1];
    if (!url) return [];
    const data = await fetch(url, { cache: 'force-cache' }).then((r) => r.arrayBuffer());
    return [{ name: family, data, weight, style: 'normal' as const }];
  } catch {
    return [];
  }
}

export default async function Image({ params }: { params: Promise<{ network: string; id: string }> }) {
  const { network, id } = await params;
  const { tone, sentence, signs } = answerFor(network, id);
  const { background, color } = BAND[tone];
  const foot = CONTRACT_ID_RE.test(id) ? `${shortId(id, 6, 6)} on Stellar ${network}` : 'Stellar';
  const fonts = (
    await Promise.all([font('Unbounded', 500, `${sentence}Keyholder`), font('Archivo', 600, foot)])
  ).flat();
  const total = signs.kind === 'keys' ? Math.min(signs.total, 9) : 1;
  const key = total <= 3 ? 150 : total <= 5 ? 124 : 92;

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '46px 54px 48px',
        background,
        color,
        fontFamily: 'Archivo',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', fontFamily: 'Unbounded', fontSize: 29 }}>
        <svg aria-hidden="true" width="38" height="38" viewBox="0 0 24 24" style={{ marginRight: 13 }}>
          <path fill={color} fillRule="evenodd" d={KEYHOLE} />
        </svg>
        Keyholder
      </div>
      <div
        style={{
          display: 'flex',
          fontFamily: 'Unbounded',
          fontSize: sentence.length > 62 ? 56 : sentence.length > 44 ? 66 : 78,
          letterSpacing: '-0.045em',
          lineHeight: 1.08,
          textWrap: 'balance',
        }}
      >
        {sentence}
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex' }}>
          {Array.from({ length: total }, (_, i) => (
            <svg
              key={i}
              aria-hidden="true"
              width={key}
              height={key}
              viewBox="0 0 24 24"
              style={{ marginRight: 14 }}
            >
              {signs.kind === 'contract' ? (
                <path fill={color} fillRule="evenodd" d={SQUARE_KEYHOLE} />
              ) : signs.kind === 'keys' && i < signs.required ? (
                <path fill={color} fillRule="evenodd" d={KEYHOLE} />
              ) : (
                <circle cx="12" cy="12" r="11.4" fill="none" stroke={color} strokeWidth="1" />
              )}
            </svg>
          ))}
        </div>
        <div style={{ display: 'flex', fontSize: 28 }}>{foot}</div>
      </div>
    </div>,
    { ...size, fonts, headers: { 'cache-control': 'public, max-age=3600, s-maxage=86400' } },
  );
}
