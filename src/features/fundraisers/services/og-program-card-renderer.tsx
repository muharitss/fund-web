import React from "react";
import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import {
  getOgProgramCardData,
  OG_CARD_DIMENSIONS,
  resolveOgCardFormat,
  type OgProgramCardRepository,
} from "@/features/fundraisers/services/og-program-card";

const ALLOWED_QUERY_KEYS = new Set(["ref", "format"]);
const VALID_OG_FORMATS = new Set(["og", "story", "square"]);
const REF_CODE_PATTERN = /^[A-Z0-9_-]{4,40}$/;

export async function renderProgramOgCardResponse(
  requestUrl: string,
  slug: string,
  repo?: OgProgramCardRepository,
): Promise<Response> {
  const { searchParams } = new URL(requestUrl);
  for (const key of searchParams.keys()) {
    if (!ALLOWED_QUERY_KEYS.has(key)) {
      return NextResponse.json(
        { error: "Parameter query tidak valid." },
        { status: 400 },
      );
    }
  }
  if (
    searchParams.getAll("ref").length > 1 ||
    searchParams.getAll("format").length > 1
  ) {
    return NextResponse.json(
      { error: "Parameter query tidak valid." },
      { status: 400 },
    );
  }

  const rawRef = searchParams.get("ref");
  const rawFormat = searchParams.get("format");
  if (rawFormat !== null && !VALID_OG_FORMATS.has(rawFormat)) {
    return NextResponse.json(
      { error: "Format poster tidak valid." },
      { status: 400 },
    );
  }
  if (rawRef !== null && !REF_CODE_PATTERN.test(rawRef.trim().toUpperCase())) {
    return NextResponse.json(
      { error: "Kode referral tidak valid." },
      { status: 400 },
    );
  }

  const format = resolveOgCardFormat(rawFormat);
  const { width, height } = OG_CARD_DIMENSIONS[format];

  const data = await getOgProgramCardData(slug, rawRef, repo);
  if (!data) {
    return NextResponse.json(
      { error: "Program tidak ditemukan atau tidak aktif." },
      { status: 404 },
    );
  }

  // Cegah ?ref=acak menembus cache CDN dan memicu render PNG baru.
  if (rawRef !== null && !data.fundraiserName) {
    const canonicalQuery = rawFormat
      ? `?format=${encodeURIComponent(rawFormat)}`
      : "";
    return new Response(null, {
      status: 302,
      headers: {
        Location: `/api/og/program/${encodeURIComponent(data.slug)}${canonicalQuery}`,
        "Cache-Control": "public, max-age=300, s-maxage=300",
      },
    });
  }

  const isVertical = format === "story";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: isVertical ? "64px 52px" : "48px 56px",
          background:
            "linear-gradient(135deg, #ecfdf5 0%, #f8fafc 55%, #d1fae5 100%)",
          color: "#0f172a",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                display: "flex",
                backgroundColor: "#059669",
                color: "#ffffff",
                fontSize: isVertical ? 24 : 20,
                fontWeight: 700,
                padding: "8px 18px",
                borderRadius: "999px",
              }}
            >
              {data.categoryName}
            </div>
            {data.isCompleted && (
              <div
                style={{
                  display: "flex",
                  backgroundColor: "#0f172a",
                  color: "#ffffff",
                  fontSize: isVertical ? 22 : 18,
                  fontWeight: 600,
                  padding: "8px 16px",
                  borderRadius: "999px",
                }}
              >
                Program Selesai
              </div>
            )}
          </div>

          {data.fundraiserName && (
            <div
              style={{
                display: "flex",
                fontSize: isVertical ? 24 : 20,
                fontWeight: 600,
                color: "#047857",
              }}
            >
              Galang Dana Bersama: {data.fundraiserName}
            </div>
          )}

          <div
            style={{
              display: "flex",
              fontSize: isVertical ? 48 : format === "square" ? 42 : 44,
              fontWeight: 800,
              lineHeight: 1.2,
              color: "#0f172a",
            }}
          >
            {data.title}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "18px",
            backgroundColor: "#ffffff",
            borderRadius: "24px",
            padding: isVertical ? "36px" : "28px 34px",
            border: "2px solid #d1fae5",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <span style={{ fontSize: 20, color: "#475569" }}>Dana Terkumpul</span>
              <span
                style={{
                  fontSize: isVertical ? 40 : 36,
                  fontWeight: 800,
                  color: "#059669",
                }}
              >
                {data.collectedLabel}
              </span>
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-end",
                gap: "4px",
              }}
            >
              <span style={{ fontSize: 18, color: "#64748b" }}>Target</span>
              <span style={{ fontSize: 24, fontWeight: 700, color: "#1e293b" }}>
                {data.targetLabel}
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              width: "100%",
              height: "18px",
              backgroundColor: "#e2e8f0",
              borderRadius: "999px",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                display: "flex",
                width: `${Math.max(4, data.percentage)}%`,
                height: "100%",
                backgroundColor: "#059669",
                borderRadius: "999px",
              }}
            />
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: 20,
              color: "#334155",
            }}
          >
            <span>
              {data.percentage}% tercapai · {data.donorCount} donatur
            </span>
            <span style={{ fontWeight: 700, color: "#059669" }}>
              Fund &amp; Zakat · Tunaikan Sekarang
            </span>
          </div>
        </div>
      </div>
    ),
    {
      width,
      height,
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=300",
      },
    },
  );
}
