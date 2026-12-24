import type { Job } from '../hooks/useJobSearch';

export interface JobSample {
  jobs: Job[];
  cities: string[];
}

interface Listing {
  id: number;
  title: string;
  organization: string;
  url: string;
  remote: boolean;
  posted_at: string;
  locations: { label: string }[];
}

// Only the public cursor goes over the wire. Keep profile and search terms local.
export async function loadJobSample(): Promise<JobSample> {
  const url = new URL('https://api.thejobsapi.com/v1/demo/jobs?limit=100');
  const jobs = new Map<number, Job>();
  const cities = new Set<string>();
  const signal = AbortSignal.timeout(20000);

  for (let page = 0; page < 5; page++) {
    const response = await fetch(url, {
      credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', signal,
    });
    if (!response.ok) throw new Error('Sample unavailable');
    const { jobs: listings, sample, next_cursor } = await response.json();
    if (sample?.country !== 'US' || !Array.isArray(listings)) throw new Error('Invalid sample');

    for (const item of listings as Listing[]) {
      if (!item.id || !item.title || !item.organization || !/^https:\/\//i.test(item.url)) continue;
      const locations = item.locations.map(loc => loc.label).filter(Boolean);
      locations.forEach(label => cities.add(label));
      jobs.set(item.id, {
        id: `sample-${item.id}`,
        job_title: item.title,
        company_name: item.organization,
        location: locations.join(' · ') || 'US',
        remote: item.remote,
        posted_at: item.posted_at,
        url: item.url,
        platform: 'The Jobs API (sample)',
      });
    }
    if (!next_cursor || jobs.size >= sample.size) break;
    url.searchParams.set('cursor', next_cursor);
  }
  return { jobs: [...jobs.values()], cities: [...cities].sort() };
}
