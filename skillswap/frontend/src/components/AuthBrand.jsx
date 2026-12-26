import { LogoMark } from './ui';

// Left-hand brand panel shared by the login and register screens.
export default function AuthBrand() {
  return (
    <section className="auth-brand">
      <div className="brand">
        <LogoMark size={38} />
        <div>
          <div className="brand-name">SkillSwap</div>
          <div className="brand-tag">Peer skill exchange</div>
        </div>
      </div>

      <div className="auth-brand-body">
        <h2 className="auth-headline">Teach one thing.<br />Learn <em>another.</em></h2>
        <p className="auth-lede">
          Students swap what they know for what they want to learn — no course fees,
          no middlemen. List a skill, find your match, meet and exchange.
        </p>
        <ul className="auth-points">
          <li>Matching finds a fair trade, both ways</li>
          <li>Meet online or offline, at a time you both pick</li>
          <li>Feedback that helps the next student trust you</li>
        </ul>
      </div>
    </section>
  );
}
