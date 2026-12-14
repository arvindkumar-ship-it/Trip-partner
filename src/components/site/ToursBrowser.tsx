'use client';

import { useMemo, useState } from 'react';
import { plural } from '@/lib/format';
import type { Tour } from '@/lib/types';
import { Icon } from '../Icon';
import { TourCard } from './TourCard';

type Sort = 'soonest' | 'price-low' | 'price-high' | 'shortest';

export function ToursBrowser({ tours, today, offerTags }: { tours: Tour[]; today: string; offerTags: Record<number, string> }) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('soonest');

  const visible = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = tours.filter((tour) => {
      const haystack = `${tour.title} ${tour.destination} ${tour.summary}`.toLowerCase();
      return words.every((word) => haystack.includes(word));
    });
    const next = (tour: Tour) => tour.dates.find((date) => date >= today) ?? '9999';
    const sorted = [...matches];
    if (sort === 'soonest') sorted.sort((a, b) => next(a).localeCompare(next(b)));
    if (sort === 'price-low') sorted.sort((a, b) => a.price - b.price);
    if (sort === 'price-high') sorted.sort((a, b) => b.price - a.price);
    if (sort === 'shortest') sorted.sort((a, b) => a.durationDays - b.durationDays);
    return sorted;
  }, [tours, query, sort, today]);

  return (
    <>
      <div className="tours-toolbar" role="search">
        <label className="tours-toolbar__search">
          <span className="visually-hidden">Search tours</span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4 4" />
          </svg>
          <input className="input" type="search" placeholder="Search by place or tour name" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label className="tours-toolbar__sort">
          <span>Sort by</span>
          <select className="input" value={sort} onChange={(event) => setSort(event.target.value as Sort)}>
            <option value="soonest">Next departure</option>
            <option value="price-low">Price: low to high</option>
            <option value="price-high">Price: high to low</option>
            <option value="shortest">Length: shortest first</option>
          </select>
        </label>
      </div>
      <p className="tours-count" aria-live="polite">
        {query ? `${plural(visible.length, 'tour')} match “${query.trim()}”` : `${plural(visible.length, 'tour')}`}
      </p>
      {visible.length ? (
        <div className="tour-grid">
          {visible.map((tour, index) => (
            <TourCard key={tour.id} tour={tour} today={today} offerHighlight={offerTags[tour.id]} priority={index < 3} />
          ))}
        </div>
      ) : (
        <div className="empty-block empty-block--small">
          <h2>No tours match “{query.trim()}”</h2>
          <p>Try a place name such as a state or city, or clear the search to see every tour.</p>
          <button type="button" className="btn" onClick={() => setQuery('')}>
            <Icon name="x" size={16} /> Clear search
          </button>
        </div>
      )}
    </>
  );
}
