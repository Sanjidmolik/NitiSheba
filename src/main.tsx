import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { FxLayer } from './components/common/FxLayer';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <>
    <App />
    <FxLayer />
  </>,
);
