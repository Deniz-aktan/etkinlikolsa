"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type Reservation = {
  id: string;
  customer_name: string | null;
  phone: string | null;
  email: string | null;
  event_date: string | null;
  start_time: string | null;
  end_time: string | null;
  people: number | null;
  message: string | null;
  status: string | null;
  events: { title: string | null } | null;
  reservation_addons: { id: string; addon_name: string }[];
};

const statuses: Record<string, { label: string; color: string }> = {
  pending: { label: "Onay bekliyor", color: "bg-amber-50 text-amber-700" },
  approved: { label: "Onaylandı", color: "bg-green-50 text-green-700" },
  rejected: { label: "Reddedildi", color: "bg-red-50 text-red-700" },
  cancelled: { label: "İptal edildi", color: "bg-slate-100 text-slate-600" },
};

function formatDate(value: string | null) {
  if (!value) return "-";
  const [year, month, day] = value.split("-");
  return `${day}.${month}.${year}`;
}

export default function SupplierPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [company, setCompany] = useState("");
  const [items, setItems] = useState<Reservation[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.replace("/tedarikci/login");
        return;
      }

      const { data: role } = await supabase.rpc("current_user_role");

      if (role !== "supplier") {
        router.replace("/tedarikci/login");
        return;
      }

      const { data: supplier, error: supplierError } = await supabase
        .from("suppliers")
        .select("id, company_name, status")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (supplierError || !supplier) {
        setError("Tedarikçi kaydınız bulunamadı.");
        setLoading(false);
        return;
      }

      setCompany(supplier.company_name ?? "");

      if (supplier.status !== "approved") {
        setError("Tedarikçi hesabınız şu anda aktif değil.");
        setLoading(false);
        return;
      }

      const { data, error: listError } = await supabase
        .from("reservations")
        .select(
          "id, customer_name, phone, email, event_date, start_time, end_time, people, message, status, events(title), reservation_addons(id, addon_name)"
        )
        .eq("supplier_id", supplier.id)
        .order("event_date", { ascending: true });

      if (listError) {
        setError("Rezervasyonlar yüklenemedi: " + listError.message);
      } else {
        setItems((data ?? []) as unknown as Reservation[]);
      }

      setLoading(false);
    }

    void load();
  }, [router]);

  async function logout() {
    await supabase.auth.signOut();
    router.replace("/tedarikci/login");
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 p-8 text-slate-500">
        Yükleniyor...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-slate-500">Tedarikçi Paneli</p>
            <h1 className="text-3xl font-black">{company || "Panelim"}</h1>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold"
          >
            Çıkış
          </button>
        </div>

        {error && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mt-6 space-y-4">
          {!error && items.length === 0 && (
            <p className="text-slate-500">Size atanmış rezervasyon yok.</p>
          )}

          {items.map((item) => {
            const status =
              statuses[item.status ?? "pending"] ?? statuses.pending;

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-black">
                      {item.events?.title ?? "Etkinlik"}
                    </h2>
                    <p className="text-sm text-slate-500">
                      {formatDate(item.event_date)} ·{" "}
                      {item.start_time?.slice(0, 5) ?? "-"} -{" "}
                      {item.end_time?.slice(0, 5) ?? "-"} · {item.people ?? "-"}{" "}
                      kişi
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${status.color}`}
                  >
                    {status.label}
                  </span>
                </div>

                <div className="mt-4 space-y-1 text-sm">
                  <p>
                    <b>Ek hizmetler:</b>{" "}
                    {item.reservation_addons.map((a) => a.addon_name).join(", ") ||
                      "Yok"}
                  </p>
                  {item.status === "approved" ? (
                    <>
                      <p>
                        <b>Müşteri:</b> {item.customer_name ?? "-"} ·{" "}
                        {item.phone ?? "-"} · {item.email ?? "-"}
                      </p>
                      {item.message && (
                        <p>
                          <b>Not:</b> {item.message}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-slate-500">
                      Müşteri bilgileri yalnızca onaylanan rezervasyonlarda
                      gösterilir.
                    </p>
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
