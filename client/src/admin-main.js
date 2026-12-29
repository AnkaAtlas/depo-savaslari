import { createNet } from './net.js';
import { mountAdmin } from './ui/admin.js';
import { iconFor } from './models/index.js';

const net = createNet();
mountAdmin(document.getElementById('admin'), { net, iconFor });
window.__admin = { net };
