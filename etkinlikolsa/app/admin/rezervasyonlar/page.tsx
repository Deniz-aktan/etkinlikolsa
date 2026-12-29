"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";

type Status = "pending" | "approved" | "rejected" | "cancelled";

type Reservation = {
  id: string;
  customer_name: string | null;
  phone: string | null;
  email: string | null;
  event_date: string | null;
  start_time: string | null;
  end_time: string | null;
  people: number | null;
  total_price: number | null;
  message: string | null;
  status: string | null;
  events: { title: string | null } | null;
  suppliers: { company_name: string | null } | null;
  reservation_addons: { id: string; addon_name: string; addon_price: number }[];
};

const labels: Record<Status, string> = {
  pending: "Bekleyen",
  approved: "Onaylanan",
  rejected: "Reddedilen",
  cancelled: "İptal",
};

const colors: Record<Status, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-green-50 text-green-700 border-green-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
  cancelled: "bg-slate-100 text-slate-600 border-slate-200",
};

const filters: ("all" | Status)[] = [
  "all",
  "pending",
  "approved",
  "rejected",
  "cancelled",
];

function money(value: number | null) {
  return new Intl.NumberFormat("tr-TR").format(Number(value ?? 0)) + " TL";
}

function formatDate(value: string | null) {
  if (!value) return "-";
  const [year, month, day] = value.split("-");
  return `${day}.${month}.${year}`;
}

function statusOf(value: string | null): Status {
  return value && value in labels ? (value as Status) : "pending";
}

export default function AdminReservationsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<Reservation[]>([]);
  const [filter, setFilter] = useState<"all" | Status>("pending");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from("reservations")
      .select(
        "id, customer_name, phone, email, event_date, start_time, end_time, people, total_price, message, status, events(title), suppliers(company_name), reservation_addons(id, addon_name, addon_price)"
      )
      .order("created_at", { ascending: false });

    if (loadError) {
      setError("Rezervasyonlar yüklenemedi: " + loadError.message);
    } else {
      setItems((data ?? []) as unknown as Reservation[]);
    }
  }, []);

  useEffect(() => {
    async function start() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.replace("/login");
        return;
      }

      const { data: role } = await supabase.rpc("current_user_role");

      if (role !== "admin" && role !== "super_admin") {
        router.replace("/");
        return;
      }

      await load();
      setLoading(false);
    }

    void start();
  }, [load, router]);

  async function changeStatus(item: Reservation, next: Status, question: string) {
    if (!window.confirm(`${item.customer_name ?? "Müşteri"}: ${question}`)) {
      return;
    }

    setError("");
    setBusyId(item.id);

    // Kayıt bu arada değiştiyse üzerine yazılmasın.
    const { data, error: updateError } = await supabase
      .from("reservations")
      .update({ status: next })
      .eq("id", item.id)
      .eq("status", statusOf(item.status))
      .select("id");

    if (updateError) {
      setError("Durum güncellenemedi: " + updateError.message);
    } else if (!data || data.length === 0) {
      setError("Kayıt güncellenmedi. Liste yenilendi, tekrar kontrol edin.");
    }

    await load();
    setBusyId("");
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 p-8 text-slate-500">
        Yükleniyor...
      </main>
    );
  }

  const visible = items.filter(
    (item) => filter === "all" || statusOf(item.status) === filter
  );

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-4xl">
        <button
          type="button"
          onClick={() => router.push("/admin")}
          className="text-sm font-semibold text-blue-600"
        >
          ← Yönetim Paneli
        </button>

        <h1 className="mt-3 text-3xl font-black">Rezervasyonlar</h1>

        <div className="mt-5 flex flex-wrap gap-2">
          {filters.map((key) => {
            const count =
              key === "all"
                ? items.length
                : items.filter((item) => statusOf(item.status) === key).length;

            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-xl border px-4 py-2 text-sm font-bold ${
                  filter === key
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-slate-200 bg-white"
                }`}
              >
                {key === "all" ? "Tümü" : labels[key]} ({count})
              </button>
            );
          })}
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mt-5 space-y-4">
          {visible.length === 0 && (
            <p className="text-slate-500">Bu bölümde rezervasyon yok.</p>
          )}

          {visible.map((item) => {
            const status = statusOf(item.status);
            const busy = busyId === item.id;

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-black">
                      {item.events?.title ?? "Silinmiş etkinlik"}
                    </h2>
                    <p className="text-sm text-slate-500">
                      {formatDate(item.event_date)} ·{" "}
                      {item.start_time?.slice(0, 5) ?? "-"} -{" "}
                      {item.end_time?.slice(0, 5) ?? "-"} · {item.people ?? "-"}{" "}
                      kişi
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-bold ${colors[status]}`}
                  >
                    {labels[status]}
                  </span>
                </div>

                <div className="mt-4 space-y-1 text-sm">
                  <p>
                    <b>Müşteri:</b> {item.customer_name ?? "-"} ·{" "}
                    {item.phone ?? "-"} · {item.email ?? "-"}
                  </p>
                  <p>
                    <b>Tedarikçi:</b>{" "}
                    {item.suppliers?.company_name ?? "Atanmamış"}
                  </p>
                  <p>
                    <b>Ek hizmetler:</b>{" "}
                    {item.reservation_addons.length === 0
                      ? "Yok"
                      : item.reservation_addons
                          .map((a) => `${a.addon_name} (${money(a.addon_price)})`)
                          .join(", ")}
                  </p>
                  {item.message && (
                    <p>
                      <b>Not:</b> {item.message}
                    </p>
                  )}
                  <p className="text-base font-black text-blue-600">
                    {money(item.total_price)}
                  </p>
                </div>

                <div className="mt-4 flex gap-3">
                  {status === "pending" && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void changeStatus(item, "approved", "Onaylansın mı?")
                        }
                        className="rounded-xl bg-green-600 px-5 py-2 text-sm font-bold text-white disabled:opacity-50"
                      >
                        Onayla
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void changeStatus(item, "rejected", "Reddedilsin mi?")
                        }
                        className="rounded-xl border border-red-300 px-5 py-2 text-sm font-bold text-red-600 disabled:opacity-50"
                      >
                        Reddet
                      </button>
                    </>
                  )}
                  {status === "approved" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void changeStatus(item, "cancelled", "İptal edilsin mi?")
                      }
                      className="rounded-xl border border-slate-300 px-5 py-2 text-sm font-bold disabled:opacity-50"
                    >
                      İptal et
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </main>
  );
}
