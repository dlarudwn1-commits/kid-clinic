// 병원 화면: 지금 여는지를 이 기기의 시각으로 다시 적는다.
import { stateText } from './lib/view.js';
import { status } from './lib/hours.js';

const p = JSON.parse(document.getElementById('clinic-data').textContent);
const el = document.getElementById('state');
const now = new Date();
el.textContent = stateText(p, now);
if (p.kind === 'kid') el.className = `state ${status(p.hours, now).open ? 'on' : 'off'}`;
