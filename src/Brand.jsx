import React from 'react';
import { Bot } from 'lucide-react';
import { VERSION } from './version.js';

import { LogoMark } from './LogoMark.jsx';

/** الهوية الموحدة. الترويسة: الشعار وحده، والتذييل: الشعار مع الكلمة */
export function Brand({ size = 'md', word = false }) {
  return <span className={`brand brand-${size}`} dir="ltr"><LogoMark />{word && <strong><span className="shine">Player</span></strong>}</span>;
}

/** Powered By M92Bot + شارة الإصدار في سطر واحد */
export function Powered() {
  return <p className="powered" dir="ltr"><Bot size={15} aria-hidden="true" /><span>Powered</span><b>M92Bot</b><i className="ver-chip" dir="ltr">v{VERSION}</i></p>;
}

export function SiteFooter() {
  return <footer className="footer"><Brand size="lg" word /><Powered /></footer>;
}
