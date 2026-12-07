// @ts-ignore
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

/// <reference lib="deno.ns" />

serve(async () => {
  try {
    const apiKey = Deno.env.get("MEDIASTACK_API_KEY");

    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: "Missing MEDIASTACK_API_KEY" }),
        { status: 500 }
      );
    }

    const url = new URL("https://api.mediastack.com/v1/news");
    url.searchParams.set("access_key", apiKey);
    url.searchParams.set("categories", "health");
    url.searchParams.set("languages","en");
    url.searchParams.set("limit", "6");
    url.searchParams.set("sort", "published_desc");

    const response = await fetch(url.toString());
    const data = await response.json();

    const cleaned = (data.data || []).map((item: {
      title: string;
      description: string;
      url: string;
      image: string;
      source: string;
      published_at: string;
      category?: string;
    }) => ({
      title: item.title,
      description: item.description,
      url: item.url,
      image: item.image,
      source: item.source,
      published_at: item.published_at,
      category: item.category || "",
    }));

    return new Response(JSON.stringify({ news: cleaned }), {
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: error?.message || "Unknown error" }),
      { status: 500 }
    );
  }
});