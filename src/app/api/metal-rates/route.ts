import { NextResponse } from "next/server";
import { fetchIbjaRates } from "@/lib/ibja";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export async function GET() {
  try {
    const rates = await fetchIbjaRates();
    return NextResponse.json(rates, {
      headers: {
        "Cache-Control": "private, no-store, max-age=0, must-revalidate",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load metal rates";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
