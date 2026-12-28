"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Addon = {
  id: string;
  name: string;
  price: number;
};

export default function AdminAddons({ eventId }: { eventId: string }) {
  const [addons, setAddons] = useState<Addon[]>([]);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const loadAddons = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from("event_addons")
      .select("id, name, price")
      .eq("event_id", eventId)
      .order("created_at", { ascending: true });

    if (loadError) {
      setError("Ek hizmetler yüklenemedi: " + loadError.message);
      return;
    }

    setAddons((data ?? []) as Addon[]);
  }, [eventId]);

  useEffect(() => {
    void loadAddons();
  }, [loadAddons]);

  async function addAddon() {
    setError("");

    const cleanName = name.trim();
    const amount = Number(price);

    if (!cleanName || price === "" || !Number.isFinite(amount) || amount < 0) {
      setError("Hizmet adını ve geçerli bir fiyat girin.");
      return;
    }

    setBusy(true);

    const { error: insertError } = await supabase
      .from("event_addons")
      .insert({ event_id: eventId, name: cleanName, price: amount });

    if (insertError) {
      setError(
        insertError.code === "23505"
          ? "Bu etkinlikte aynı adlı bir hizmet zaten var."
          : "Hizmet eklenemedi: " + insertError.message
      );
    } else {
      setName("");
      setPrice("");
      await loadAddons();
    }

    setBusy(false);
  }

  async function deleteAddon(addon: Addon) {
    if (!window.confirm(`"${addon.name}" hizmetini silmek istiyor musun?`)) {
      return;
    }

    setError("");
    setBusy(true);

    const { error: deleteError } = await supabase
      .from("event_addons")
      .delete()
      .eq("id", addon.id);

    if (deleteError) {
      setError("Hizmet silinemedi: " + deleteError.message);
    } else {
      await loadAddons();
    }

    setBusy(false);
  }

  // Enter tuşu etkinlik formunu göndermesin, hizmeti eklesin.
  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      if (!busy) void addAddon();
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 p-5">
      <h3 className="text-sm font-bold text-slate-700">Ek Hizmetler</h3>
      <p className="mt-1 text-xs text-slate-500">
        Ekleme ve silme hemen kaydedilir.
      </p>

      {error && (
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mt-4 space-y-2">
        {addons.length === 0 && (
          <p className="text-sm text-slate-500">Henüz ek hizmet yok.</p>
        )}

        {addons.map((addon) => (
          <div
            key={addon.id}
            className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm"
          >
            <span className="font-semibold text-slate-800">{addon.name}</span>
            <span className="flex items-center gap-4">
              <span>
                {new Intl.NumberFormat("tr-TR").format(Number(addon.price))} TL
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void deleteAddon(addon)}
                className="font-semibold text-red-600 disabled:opacity-50"
              >
                Sil
              </button>
            </span>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Hizmet adı"
          className="flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500"
        />
        <input
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          onKeyDown={handleKeyDown}
          type="number"
          min="0"
          step="0.01"
          placeholder="Fiyat (TL)"
          className="rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 sm:w-40"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void addAddon()}
          className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          Ekle
        </button>
      </div>
    </div>
  );
}
