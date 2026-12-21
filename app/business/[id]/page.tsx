import { getPool } from "@/lib/db";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

type Business = {
  id: string;
  name: string;
  category: string | null;
  district: string | null;
  description: string | null;
  address: string | null;
  rating: number | null;
};

type Service = {
  id: string;
  business_id: string;
  name: string;
  price: number;
  duration_min: number;
  created_at: string;
};

type Props = { params: Promise<{ id: string }> };

// Cache Components: request-time data (params + DB) must sit behind Suspense so the shell can prerender.
export default function BusinessPage({ params }: Props) {
  return (
    <Suspense fallback={<main className="page-container"><p style={{ padding: "48px 0" }}>Yuklanmoqda…</p></main>}>
      <BusinessContent params={params} />
    </Suspense>
  );
}

async function BusinessContent({ params }: Props) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) {
    notFound();
  }

  const pool = getPool();
  const [businessResult, servicesResult] = await Promise.all([
    pool.query<Business>(
      `SELECT id::text AS id, name, category, district, description, address, rating::float8 AS rating
       FROM businesses
       WHERE id = $1`,
      [id],
    ),
    pool.query<Service>(
      `SELECT id::text AS id, business_id::text AS business_id, name, price::float8 AS price, duration_min, created_at
       FROM services
       WHERE business_id = $1
       ORDER BY id ASC`,
      [id],
    ),
  ]);

  const business = businessResult.rows[0];
  if (!business) {
    notFound();
  }
  const services = servicesResult.rows;

  return (
    <main>
      <section className="results-section page-container">
        <div className="results-heading">
          <div>
            <span className="section-eyebrow">XIZMATLAR</span>
            <h1>{business.name}</h1>
          </div>
          <Link className="btn" href={`/book?business=${business.id}`}>Bron qilish ↗</Link>
        </div>

        {(business.category || business.district || business.address) && (
          <div className="status-message" style={{ minHeight: "auto", padding: "12px 24px" }}>
            <p className="business-category" style={{ margin: 0 }}>
              {business.category || "Kategoriya ko‘rsatilmagan"}
              {business.district && (
                <>
                  &nbsp;|&nbsp;
                  {business.district}
                </>
              )}
            </p>
            {business.address && (
              <p className="business-location" style={{ margin: "4px 0 0 0", display: "flex", alignItems: "center", gap: 6 }}>
                {business.address}
              </p>
            )}
          </div>
        )}

        <div className="status-message" style={{ minHeight: "auto", marginTop: 24 }}>
          <h2 style={{ margin: "0 0 12px 0", fontSize: 18, fontWeight: 650 }}>
            Xizmatlar va narxlar
          </h2>
          {services.length === 0 ? (
            <p style={{ color: "#6f7a74" }}>Bu biznes hali xizmat qo‘shmagan.</p>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ textAlign: "left", borderBottom: "1px solid #e7ebe7" }}>
                  <th style={{ padding: "10px", color: "#59665e", fontSize: 12, fontWeight: 650 }}>
                    Xizmat
                  </th>
                  <th style={{ padding: "10px", color: "#59665e", fontSize: 12, fontWeight: 650, textAlign: "right" }}>
                    Narx
                  </th>
                  <th style={{ padding: "10px", color: "#59665e", fontSize: 12, fontWeight: 650, textAlign: "right" }}>
                    Davomiylik
                  </th>
                </tr>
              </thead>
              <tbody>
                {services.map((service) => (
                  <tr key={service.id} style={{ borderBottom: "1px solid #e7ebe7" }}>
                    <td style={{ padding: "12px 10px", fontSize: 14 }}>
                      {service.name}
                    </td>
                    <td style={{ padding: "12px 10px", fontSize: 14, textAlign: "right", fontWeight: 600 }}>
                      {service.price.toLocaleString("uz-UZ", { style: "currency", currency: "UZS" })}
                    </td>
                    <td style={{ padding: "12px 10px", fontSize: 14, textAlign: "right", color: "#6f7a74" }}>
                      {service.duration_min} daqiqa
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </main>
  );
}
