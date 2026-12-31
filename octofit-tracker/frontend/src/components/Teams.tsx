import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Team = {
  name: string;
  members?: unknown[];
};

export default function Teams() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getJson<{ teams: Team[] }>('/api/teams')
      .then((data) => setTeams(data.teams))
      .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : 'Unable to load teams'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section>
      <h1>Teams</h1>
      {loading && <p role="status">Loading teams...</p>}
      {!loading && error && <p role="alert">Unable to load teams: {error}</p>}
      {!loading && !error && teams.length === 0 && <p>No teams found.</p>}
      {!loading && !error && teams.map((team, index) => (
        <article className="card mb-2" key={`${team.name}-${index}`}>
          <div className="card-body"><h2 className="h5">{team.name}</h2></div>
        </article>
      ))}
    </section>
  );
}
