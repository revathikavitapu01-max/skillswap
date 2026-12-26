import { Component } from 'react';
import { Link } from 'react-router-dom';

// Catches render/effect crashes in a page so one bad page never
// white-screens the whole app — the sidebar stays usable.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Page crashed:', error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="empty" role="alert">
        <div className="empty-title">Something went wrong on this page</div>
        <div className="empty-body">
          The rest of SkillSwap is fine — try reloading, or head back to the dashboard.
          <div className="row" style={{ marginTop: 14, justifyContent: 'center' }}>
            <button className="btn btn-sm" onClick={() => window.location.reload()}>Reload page</button>
            <Link className="btn btn-light btn-sm" to="/">Go to dashboard</Link>
          </div>
        </div>
      </div>
    );
  }
}
