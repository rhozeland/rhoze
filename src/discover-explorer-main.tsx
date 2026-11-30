import {createRoot} from 'react-dom/client';
import DiscoverDirectory from './create/DiscoverDirectory';
import './index.css';
import { applyProjectCardMeta } from '../public/discover-card-meta.js';
applyProjectCardMeta(document.getElementById('projectsGrid'));
const el=document.getElementById('discover-explorer-root');
if(el)createRoot(el).render(<DiscoverDirectory/>);
