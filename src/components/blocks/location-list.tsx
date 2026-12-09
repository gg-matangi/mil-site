import { TextLink } from '@/components/ui/text-link';
import styles from './location-list.module.css';

export type LocationItem = { id: string; label: string; addressLines: string[]; mapsQuery: string };

/** Google Maps search link: no embedded map, no API key, nothing loaded until the visitor clicks. */
export function mapsUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function LocationList({ locations, headingLevel = 'h3' }: { locations: LocationItem[]; headingLevel?: 'h3' | 'h4' }) {
  if (locations.length === 0) return null;
  const Heading = headingLevel;
  return (
    <ul className={styles.list}>
      {locations.map((loc) => (
        <li key={loc.id}>
          <div className={styles.card}>
            <Heading className={styles.label}>{loc.label}</Heading>
            <address className={styles.address}>
              {loc.addressLines.map((line) => (
                <span key={line}>
                  {line}
                  <br />
                </span>
              ))}
            </address>
            <TextLink href={mapsUrl(loc.mapsQuery)} external>
              Open {loc.label} in Google Maps
            </TextLink>
          </div>
        </li>
      ))}
    </ul>
  );
}
