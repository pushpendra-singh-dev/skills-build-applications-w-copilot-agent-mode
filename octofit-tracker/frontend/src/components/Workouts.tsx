import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Workout = {
  title: string;
  reason?: string;
};

export default function Workouts() {
  const [suggestions, setSuggestions] = useState<Workout[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getJson<{ suggestions: Workout[] }>(`/api/workouts/suggestions/${encodeURIComponent('mona@example.com')}`)
      .then((data) => setSuggestions(data.suggestions))
      .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : 'Unable to load workout suggestions'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section>
      <h1>Workout suggestions</h1>
      {loading && <p role="status">Loading workout suggestions...</p>}
      {!loading && error && <p role="alert">Unable to load workout suggestions: {error}</p>}
      {!loading && !error && suggestions.length === 0 && <p>No workout suggestions found.</p>}
      {!loading && !error && suggestions.map((workout, index) => (
        <article className="card mb-2" key={`${workout.title}-${index}`}>
          <div className="card-body">
            <h2 className="h5">{workout.title}</h2>
            {workout.reason && <p>{workout.reason}</p>}
          </div>
        </article>
      ))}
    </section>
  );
}
