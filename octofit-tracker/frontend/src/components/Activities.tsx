import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Activity = {
  type: string;
  minutes: number;
  points: number;
};

export default function Activities() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getJson<{ activities: Activity[] }>('/api/activities')
      .then((data) => setActivities(data.activities))
      .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : 'Unable to load activities'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section>
      <h1>Activities</h1>
      {loading && <p role="status">Loading activities...</p>}
      {!loading && error && <p role="alert">Unable to load activities: {error}</p>}
      {!loading && !error && activities.length === 0 && <p>No activities found.</p>}
      {!loading && !error && activities.map((activity, index) => (
        <article className="card mb-2" key={`${activity.type}-${index}`}>
          <div className="card-body">
            <h2 className="h5">{activity.type}</h2>
            <p>{activity.minutes} minutes, {activity.points} points</p>
          </div>
        </article>
      ))}
    </section>
  );
}
