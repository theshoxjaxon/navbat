import { getPool } from "@/lib/db";
import type { QueryResultRow } from "pg";

type BusinessRow = QueryResultRow & {
  id: string;
  name: string;
  category: string | null;
  district: string | null;
  description: string | null;
  address: string | null;
  rating: number | null;
};

type SortOrder = "rating" | "name" | "newest";

const sortExpressions: Record<SortOrder, string> = {
  rating: "rating DESC NULLS LAST, created_at DESC, id ASC",
  name: "name ASC, id ASC",
  newest: "created_at DESC, id ASC",
};

function parsePositiveInteger(value: string | null, fallback: number) {
  if (value === null) {
    return fallback;
  }

  if (!/^\d+$/.test(value)) {
    return null;
  }

  const parsedValue = Number(value);
  return Number.isSafeInteger(parsedValue) && parsedValue > 0
    ? parsedValue
    : null;
}

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const q = (searchParams.get("q") ?? "").trim();
  const category = (searchParams.get("category") ?? "").trim();
  const district = (searchParams.get("district") ?? "").trim();
  const sort = searchParams.get("sort") ?? "rating";
  const page = parsePositiveInteger(searchParams.get("page"), 1);
  const limit = parsePositiveInteger(searchParams.get("limit"), 10);

  if (page === null || limit === null || limit > 50) {
    return Response.json(
      { error: "page musbat son, limit esa 1 dan 50 gacha bo‘lishi kerak." },
      { status: 400 },
    );
  }

  if (q.length > 200 || category.length > 100 || district.length > 100) {
    return Response.json(
      { error: "Qidiruv qiymatlari ruxsat etilgan uzunlikdan oshdi." },
      { status: 400 },
    );
  }

  if (sort !== "rating" && sort !== "name" && sort !== "newest") {
    return Response.json(
      { error: "sort qiymati rating, name yoki newest bo‘lishi kerak." },
      { status: 400 },
    );
  }

  const offset = (page - 1) * limit;
  if (!Number.isSafeInteger(offset)) {
    return Response.json(
      { error: "So‘ralgan sahifa raqami juda katta." },
      { status: 400 },
    );
  }

  if (!process.env.DATABASE_URL) {
    return Response.json(
      { error: "DATABASE_URL sozlanmagan. PostgreSQL ulanishini sozlang." },
      { status: 503 },
    );
  }

  const conditions: string[] = [];
  const values: string[] = [];

  if (q) {
    values.push(`%${q}%`);
    const searchParameter = `$${values.length}`;
    conditions.push(
      `(name ILIKE ${searchParameter} OR description ILIKE ${searchParameter} OR address ILIKE ${searchParameter})`,
    );
  }

  if (category) {
    values.push(category);
    conditions.push(`LOWER(category) = LOWER($${values.length})`);
  }

  if (district) {
    values.push(district);
    conditions.push(`LOWER(district) = LOWER($${values.length})`);
  }

  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  try {
    const pool = getPool();
    const countResult = await pool.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total FROM businesses ${whereClause}`,
      values,
    );
    const dataResult = await pool.query<BusinessRow>(
      `SELECT
        id::text AS id,
        name,
        category,
        district,
        description,
        address,
        rating::float8 AS rating
      FROM businesses
      ${whereClause}
      ORDER BY ${sortExpressions[sort]}
      LIMIT $${values.length + 1}
      OFFSET $${values.length + 2}`,
      [...values, limit, offset],
    );

    return Response.json({
      data: dataResult.rows,
      total: Number(countResult.rows[0].total),
      page,
    });
  } catch (error) {
    console.error("GET /api/businesses failed:", error);
    return Response.json(
      { error: "Bizneslarni yuklashda server xatoligi yuz berdi." },
      { status: 500 },
    );
  }
}
