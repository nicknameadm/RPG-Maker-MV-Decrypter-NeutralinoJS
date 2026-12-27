// Vite-owned application entry point.
import './styles/style.css';
import './ui/icon.ts';
import Neutralino from './platform/neutralino.ts';
import './controllers/batch-controller.ts';

// The bundled API is available in browser builds too. Neutralino injects
// NL_PORT before loading the page, so only expose/init the native client there.
if (window.NL_PORT !== undefined) {
    window.Neutralino = Neutralino;
    Neutralino.init();
}
