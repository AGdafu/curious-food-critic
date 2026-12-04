import { NextResponse } from "next/server";
import { searchReviews, searchRestaurants } from "@/lib/queries";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  if (!q) return NextResponse.json({ restaurants: [], reviews: [] });
  return NextResponse.json({
    restaurants: searchRestaurants(q, 12),
    reviews: searchReviews(q, 20),
  });
}
