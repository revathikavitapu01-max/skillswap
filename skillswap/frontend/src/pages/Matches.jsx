import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Avatar, Empty, ErrorBox, Icon, Loading, PageHead } from '../components/ui';
import SendRequest from '../components/SendRequest';

export default function Matches() {
  const [matches, setMatches] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/matches').then((d) => setMatches(d.matches)).catch((e) => setError(e.message));
  }, []);

  if (error) return <ErrorBox error={error} />;
  if (!matches) return <Loading />;

  return (
    <div>
      <PageHead
        eyebrow="Mutual matches"
        title="A fair trade, both ways"
        sub="These students can teach something you want to learn — and want to learn something you teach. Nobody pays, everybody gains."
      />

      {matches.length === 0 ? (
        <Empty title="No mutual matches yet">
          Matching needs both sides of your list filled in. Add teach and learn skills in{' '}
          <Link to="/my-skills">My Skills</Link>, or browse <Link to="/explore">Explore</Link> meanwhile.
        </Empty>
      ) : (
        <div className="grid">
          {matches.map((m) => (
            <article className="card" key={m.user._id}>
              <div className="person-head">
                <Avatar user={m.user} size={48} />
                <div>
                  <div className="person-name">{m.user.name}</div>
                  <div className="person-meta">{m.user.college || 'Student'}{m.user.bio ? ` · ${m.user.bio}` : ''}</div>
                </div>
              </div>

              <div className="swap-line">
                <div className="swap-side learn">
                  <div className="swap-label">They teach you</div>
                  {m.theyCanTeachYou.map((s) => <span className="chip chip-learn" key={s}>{s}</span>)}
                </div>
                <div className="swap-mid"><Icon name="swap" size={19} /></div>
                <div className="swap-side teach">
                  <div className="swap-label">You teach them</div>
                  {m.youCanTeachThem.map((s) => <span className="chip" key={s}>{s}</span>)}
                </div>
              </div>

              <div className="card-foot">
                <button className={`btn btn-sm ${openId === m.user._id ? 'btn-light' : ''}`}
                  onClick={() => setOpenId(openId === m.user._id ? null : m.user._id)}>
                  {openId === m.user._id ? 'Close' : <>Send exchange request <Icon name="arrow" size={14} /></>}
                </button>
              </div>
              {openId === m.user._id && (
                <SendRequest receiver={m.user} defaultOffered={m.youCanTeachThem[0]} defaultRequested={m.theyCanTeachYou[0]} />
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
