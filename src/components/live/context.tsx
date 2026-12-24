"use client";
import { createContext, useContext } from "react";
import type { Data, Run } from "./LivePortal";
import type { LiveAction } from "@/hooks/useLiveAction";
export type Access = {
  eventId: string;
  online: boolean;
  busy: boolean;
  login: (name: string, password: string, id: string) => void;
};
export type Live = {
  data: Data;
  run: Run;
  name: string;
  profile?: Record<string, unknown>;
  predict: (name: string) => Promise<void>;
  submit: (answer: string) => Promise<unknown>;
  dispatch: (
    action: LiveAction,
    payload: Record<string, unknown>,
  ) => Promise<void>;
  save: (fields: Record<string, string>, photo?: File) => Promise<void>;
};
export const AuthContext = createContext<Access | null>(null);
export const EventContext = createContext<Live | null>(null);
export const useAccess = () => useContext(AuthContext);
export const useEvent = () => useContext(EventContext);
export function EventField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm font-semibold text-slate-600">
      6-digit session code or Event ID
      <input
        className="mt-2 block w-full rounded-2xl px-4 py-3 ring-1 ring-slate-300"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
      />
    </label>
  );
}
