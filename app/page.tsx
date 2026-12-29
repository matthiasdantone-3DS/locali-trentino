import { requireAdmin } from "@/lib/admin";
import { emailConfigured } from "@/lib/letter";
import { listVenues } from "@/lib/db";
import { getLoyaltyPrice } from "@/lib/loyalty";
import Dashboard from "./Dashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const admin = await requireAdmin();
  if (!admin.ok) {
    return (
      <main className="shell">
        <div className="gate">
          <div className="card">
            <h1>Locali Trentino</h1>
            <p className="muted">
              Pannello di controllo per trovare locali senza sito, vedere le demo e approvare gli invii.
              È riservato a Matthias.
            </p>
            {admin.status === 401 ? (
              <a className="btn" href="/auth/freebuff/signin?returnTo=/">
                Accedi con Freebuff
              </a>
            ) : (
              <p className="muted">Questo pannello è riservato al proprietario.</p>
            )}
          </div>
        </div>
      </main>
    );
  }

  const venues = await listVenues(admin.db);
  const loyaltyPrice = await getLoyaltyPrice(admin.db);
  return (
    <main className="shell">
      <div className="topbar">
        <a className="brand" href="/">
          Locali <span>Trentino</span>
        </a>
        <div className="who">
          <span>{admin.user.name ?? admin.user.email ?? "Matthias"}</span>
          <form method="post" action="/auth/freebuff/signout">
            <button className="btn ghost small" type="submit">
              Esci
            </button>
          </form>
        </div>
      </div>
      <Dashboard venues={venues} emailReady={emailConfigured(admin.env)} loyaltyPrice={loyaltyPrice} />
    </main>
  );
}
