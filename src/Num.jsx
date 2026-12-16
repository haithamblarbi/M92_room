import React from 'react';
/** يعزل الأرقام والنطاقات (2–100+) داخل النص العربي حتى لا ينعكس ترتيبها */
export function Num({ children }) {
  return String(children).split(/([0-9٠-٩][0-9٠-٩+–-]*)/).map((part, i) => (i % 2 ? <bdi key={i} dir="ltr" className="num">{part}</bdi> : part));
}
