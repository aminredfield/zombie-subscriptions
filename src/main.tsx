import { render } from 'preact';
// Global styles first, so component CSS (imported by App) can override them.
import './styles/tokens.css';
import './styles/reset.css';
import './styles/animations.css';
import { App } from './ui/App';

const root = document.getElementById('app');
if (root) {
  render(<App />, root);
}
