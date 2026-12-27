import { mountRush } from './rush-ui.js';
mountRush(document.getElementById('app'), { onExit: () => { location.href = '/'; } });
