import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button, ButtonLink } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { PlaceholderNote } from '@/components/ui/placeholder-note';
import { ResponsiveImage } from '@/components/ui/responsive-image';
import { TextLink } from '@/components/ui/text-link';
import { VisuallyHidden } from '@/components/ui/visually-hidden';

vi.mock('@/generated/image-manifest.json', () => ({
  default: {
    'capability/matangi-infrastructure': {
      width: 1600,
      height: 897,
      alt: 'Matangi Industries plant',
      fallback: { src: '/images/capability/matangi-infrastructure-1200.jpg', width: 1200 },
      avif: [
        { src: '/images/capability/matangi-infrastructure-480.avif', width: 480 },
        { src: '/images/capability/matangi-infrastructure-1600.avif', width: 1600 },
      ],
      webp: [{ src: '/images/capability/matangi-infrastructure-480.webp', width: 480 }],
    },
  },
}));

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('UI primitives', () => {
  it('ButtonLink renders an <a> with the href; Button renders a <button type>', () => {
    const link = renderToStaticMarkup(
      <ButtonLink href="/contact/" variant="cta" icon="arrow-right">
        Send enquiry
      </ButtonLink>,
    );
    // next/link adds the trailing slash from next.config at build time (checked in e2e);
    // the unit environment has no Next config, so both forms are accepted here.
    expect(link).toMatch(/^<a [^>]*href="\/contact\/?"/);
    expect(link).toContain('Send enquiry');
    expect(link).not.toContain('<button');

    const button = renderToStaticMarkup(
      <Button type="submit" loading>
        Send
      </Button>,
    );
    expect(button).toMatch(/^<button [^>]*type="submit"/);
    expect(button).toContain('aria-busy="true"');
  });

  it('Icon is aria-hidden by default and labelled when a label is given', () => {
    const hidden = renderToStaticMarkup(<Icon name="check" />);
    expect(hidden).toContain('aria-hidden="true"');
    expect(hidden).not.toContain('role="img"');
    const labelled = renderToStaticMarkup(<Icon name="phone" label="Phone" />);
    expect(labelled).toContain('role="img"');
    expect(labelled).toContain('aria-label="Phone"');
    expect(labelled).not.toContain('aria-hidden');
  });

  it('TextLink marks external links with an icon and hidden text', () => {
    const external = renderToStaticMarkup(<TextLink href="https://matangiindustries.hirin.ai/careers">View current openings</TextLink>);
    expect(external).toContain('rel="noopener"');
    expect(external).toContain('(opens external site)');
    const internal = renderToStaticMarkup(<TextLink href="/about/">About</TextLink>);
    expect(internal).not.toContain('opens external site');
  });

  it('VisuallyHidden uses the shared utility class', () => {
    expect(renderToStaticMarkup(<VisuallyHidden>hidden text</VisuallyHidden>)).toBe('<span class="visually-hidden">hidden text</span>');
  });

  it('ResponsiveImage outputs <picture> with AVIF/WebP sources, width, height, alt and lazy loading', () => {
    const html = renderToStaticMarkup(<ResponsiveImage id="capability/matangi-infrastructure" sizes="(min-width: 1024px) 50vw, 100vw" />);
    expect(html).toMatch(/^<picture/);
    expect(html).toContain('type="image/avif"');
    expect(html).toContain('matangi-infrastructure-480.avif 480w, /images/capability/matangi-infrastructure-1600.avif 1600w');
    expect(html).toContain('type="image/webp"');
    expect(html).toContain('width="1600"');
    expect(html).toContain('height="897"');
    expect(html).toContain('alt="Matangi Industries plant"');
    expect(html).toContain('loading="lazy"');
    const priority = renderToStaticMarkup(<ResponsiveImage id="capability/matangi-infrastructure" priority alt="" />);
    expect(priority).toContain('loading="eager"');
    expect(priority).toContain('alt=""');
  });

  it('ResponsiveImage renders nothing for an unknown id', () => {
    expect(renderToStaticMarkup(<ResponsiveImage id="missing/image" />)).toBe('');
  });

  it('PlaceholderNote is hidden when SHOW_PLACEHOLDERS=false and visible when true', () => {
    vi.stubEnv('SHOW_PLACEHOLDERS', 'false');
    expect(renderToStaticMarkup(<PlaceholderNote id="PH-06" ownerAction="Supply leadership names" />)).toBe('');
    vi.stubEnv('SHOW_PLACEHOLDERS', 'true');
    const html = renderToStaticMarkup(<PlaceholderNote id="PH-06" label="Leadership" ownerAction="Supply leadership names" />);
    expect(html).toMatch(/^<aside/);
    expect(html).toContain('PLACEHOLDER PH-06');
    expect(html).toContain('Supply leadership names');
  });
});
