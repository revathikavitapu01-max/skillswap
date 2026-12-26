import { useEffect, useState } from 'react';
import { api } from '../api';
import { Avatar, Empty, ErrorBox, Loading, PageHead, Stars, fmtDateTime } from '../components/ui';

function ReviewCard({ review, person, direction }) {
  return (
    <article className="card">
      <div className="spread">
        <div className="person-head">
          <Avatar user={person} size={40} />
          <div>
            <div className="person-name" style={{ fontSize: 16 }}>{person?.name || 'Former student'}</div>
            <div className="person-meta">{direction}{review.createdAt ? ` · ${fmtDateTime(review.createdAt)}` : ''}</div>
          </div>
        </div>
        <Stars value={review.rating} />
      </div>
      {review.comment
        ? <div className="quote">“{review.comment}”</div>
        : <p className="muted" style={{ margin: '12px 0 0', fontSize: 14 }}>No written comment.</p>}
    </article>
  );
}

export default function Reviews() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/reviews/mine').then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;

  return (
    <div>
      <PageHead
        eyebrow="Reviews"
        title="Your reputation"
        sub="Ratings from completed exchanges help other students trust you as a swap partner."
        action={(
          <div className="mode-note">
            <span className="dot" />
            Average&nbsp;<Stars value={data.avgRating} />
          </div>
        )}
      />

      <div className="section-head" style={{ marginTop: 8 }}>
        <h2>Received</h2><span className="count">{data.received.length} total</span>
      </div>
      {data.received.length === 0 ? (
        <Empty title="No reviews yet">Complete an exchange to get rated by your partner.</Empty>
      ) : (
        <div className="grid">
          {data.received.map((r) => (
            <ReviewCard key={r._id} review={r} person={r.reviewer} direction="Reviewed you" />
          ))}
        </div>
      )}

      <div className="section-head">
        <h2>Given</h2><span className="count">{data.given.length} total</span>
      </div>
      {data.given.length === 0 ? (
        <Empty title="You have not reviewed anyone yet">
          Use “Review partner” on an accepted request after your session.
        </Empty>
      ) : (
        <div className="grid">
          {data.given.map((r) => (
            <ReviewCard key={r._id} review={r} person={r.reviewee} direction="You reviewed them" />
          ))}
        </div>
      )}
    </div>
  );
}
