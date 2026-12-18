import React from 'react';

export function PageHeader({ eyebrow, title, desc, action }) {
  return (
    <div className="page-head">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="muted">{desc}</p>
      </div>
      {action || null}
    </div>
  );
}

export function StatusBadge({ value }) {
  const normalized = String(value || 'INFO').toLowerCase().replace(/\s+/g, '_');
  return <span className={`status ${normalized}`}>{String(value || '').replaceAll('_', ' ')}</span>;
}

export function EmptyRow({ colSpan, text }) {
  return (
    <tr>
      <td colSpan={colSpan} className="empty">
        {text}
      </td>
    </tr>
  );
}
