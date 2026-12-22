// Vite-owned application entry point.
import './styles/style.css';
import * as Neutralino from '@neutralinojs/lib';
import './controllers/batch-controller.js';

// Keep the legacy controller's runtime detection compatible with the bundled
// client. The npm module exports the API but does not create window.Neutralino.
globalThis.Neutralino = Neutralino;
Neutralino.init();
