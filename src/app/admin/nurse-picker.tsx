"use client";

import { useState, type ReactNode } from "react";

type Choice = {
  id: string;
  name: string;
  interested: boolean;
  volunteer: boolean;
  available: boolean;
  declined: boolean;
  details: ReactNode;
};

export function NursePicker({ choices }: { choices: Choice[] }) {
  const [id, select] = useState("");
  const current = choices.find(n => n.id === id);
  const groups = [
    { label: "Interested in travel", items: choices.filter(n => n.interested) },
    { label: "Volunteers", items: choices.filter(n => n.volunteer) },
    { label: "Available for this shift", items: choices.filter(n => !n.volunteer && n.available && !n.declined) },
    { label: "Confirm availability first", items: choices.filter(n => !n.interested && !n.available && !n.declined) },
    { label: "Previously declined", items: choices.filter(n => n.declined) },
  ];
  if (!choices.length) return <p className="text-sm text-slate-600">No other staff match the role and specialty without a scheduling conflict.</p>;
  return <div className="space-y-3">
    <div className="flex flex-wrap gap-2">
      {choices.filter(n=>n.interested||n.volunteer).map(n=>
        <button type="button" key={n.id} aria-pressed={id===n.id} onClick={()=>select(n.id)}
          className="rounded-lg bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-900 aria-pressed:bg-teal-900 aria-pressed:text-white">
          Review {n.name}
        </button>)}
    </div>
    <label className="block text-sm font-semibold">
      Choose a nurse
      <select value={current?.id ?? ""} onChange={event=>select(event.target.value)}
        className="mt-1.5 block min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base font-normal focus:border-teal-700 sm:max-w-md sm:text-sm">
        <option value="">Select a nurse</option>
        {groups.map(group => group.items.length > 0 && <optgroup label={group.label} key={group.label}>
          {group.items.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
        </optgroup>)}
      </select>
    </label>
    {current && <div key={current.id} className="rounded-xl bg-slate-50 p-3">{current.details}</div>}
  </div>;
}
