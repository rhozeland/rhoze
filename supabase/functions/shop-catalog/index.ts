// Public proxy for the rhozeland.shop Online Store collections.
// The browser can read collection JSON directly today. This function is the
// fallback when that read is blocked, so /shop still receives live products.
const HANDLES = ["frontpage", "solstalgia-mall", "indolestic"];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function slim(product: {
  handle?: string;
  title?: string;
  images?: { src?: string }[];
  variants?: { id?: number | string; title?: string; price?: string; available?: boolean }[];
}) {
  return {
    handle: product.handle,
    title: product.title,
    images: (product.images || []).slice(0, 4).map((image) => ({ src: image.src })),
    variants: (product.variants || []).map((variant) => ({
      id: variant.id,
      title: variant.title,
      price: variant.price,
      available: variant.available,
    })),
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const collections = await Promise.all(HANDLES.map(async (handle) => {
      const res = await fetch(`https://rhozeland.shop/collections/${handle}/products.json?limit=250`);
      if (!res.ok) throw new Error(`upstream ${res.status}`);
      const data = await res.json();
      const products = Array.isArray(data?.products) ? data.products.map(slim) : [];
      return { handle, products };
    }));
    return new Response(JSON.stringify({ collections }), {
      headers: {
        ...corsHeaders,
        "content-type": "application/json",
        "cache-control": "public, max-age=120",
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: "shop unavailable" }), {
      status: 502,
      headers: { ...corsHeaders, "content-type": "application/json" },
    });
  }
});
