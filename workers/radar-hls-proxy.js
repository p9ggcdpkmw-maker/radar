// Yalnız izinli alan adları (radyo istasyonları + okuma modunun açtığı haber kaynakları) proxy'lenir;
// genel proxy olarak kullanılmasın (kota). Alt alan adları da geçer (ör. 25643.live.streamtheworld.com).
// Yeni haber kaynağı/radyo eklenince buraya da ekle; tests/worker_hls.mjs listeyi kilitler.
export const ALLOW = [
  // Radyo
  "radyotvonline.net", "radyositesihazir.com", "streamtheworld.com", "powerapp.com.tr", "duhnet.tv",
  // Haber kaynakları (radar/config.py CATEGORIES + haber/arşiv linkleri)
  "donanimhaber.com", "shiftdelete.net", "webtekno.com", "webrazzi.com", "ntv.com.tr", "bbc.com", "bbci.co.uk",
  "bloomberght.com", "ekonomim.com", "trthaber.com", "hamileyim.net", "elle.com.tr", "haberturk.com",
  "aa.com.tr", "diken.com.tr", "hurriyet.com.tr", "mhahaber.com", "milliyet.com.tr", "gamerpower.com",
  "merlininkazani.com", "ign.com", "pcgamer.com", "gamesradar.com", "rockpapershotgun.com", "gameinformer.com", "gamespot.com", "eurogamer.net", "evrimagaci.org", "tubitak.gov.tr",
];
const MAX_M3U8 = 2 * 1024 * 1024;
const MAX_REDIRECTS = 3;

export function allowed(u) {
  let x;
  try { x = new URL(u); } catch (e) { return false; }
  if (x.protocol !== "https:" && x.protocol !== "http:") return false;
  const h = x.hostname.toLowerCase().replace(/^www\./, "");
  return ALLOW.some((d) => h === d || h.endsWith("." + d));
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const targetUrl = url.searchParams.get("url");

    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,HEAD,OPTIONS",
      "Access-Control-Max-Age": "86400",
      "Access-Control-Expose-Headers": "Content-Length, Content-Range",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Yalnız GET/HEAD.", { status: 405, headers: corsHeaders });
    }
    if (!targetUrl) {
      return new Response("Lütfen ?url= parametresi ile bir .m3u8 adresi girin.", { status: 400, headers: corsHeaders });
    }

    try {
      // Yönlendirmeler elle izlenir: her adımda hedef yeniden izin listesinden geçer.
      let target = targetUrl, response;
      for (let i = 0; ; i++) {
        if (!allowed(target)) {
          return new Response("Bu adres izinli değil.", { status: 403, headers: corsHeaders });
        }
        // TRT gibi katı sunucular için gerekli başlıklar
        response = await fetch(target, {
          method: request.method,
          redirect: "manual",
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Accept": "/",
            "Referer": new URL(target).origin + "/",
          },
        });
        const loc = response.status >= 300 && response.status < 400 && response.headers.get("location");
        if (!loc) break;
        if (i >= MAX_REDIRECTS) {
          return new Response("Çok fazla yönlendirme.", { status: 502, headers: corsHeaders });
        }
        target = new URL(loc, target).toString();
      }

      const contentType = response.headers.get("content-type") || "";

      // M3U8 listesi geliyorsa: içindeki segment URL'lerini de proxy'e yönlendir
      if (request.method === "GET" && (contentType.includes("mpegurl") || target.includes(".m3u8"))) {
        if (Number(response.headers.get("content-length") || 0) > MAX_M3U8) {
          return new Response("Liste çok büyük.", { status: 413, headers: corsHeaders });
        }
        let text = await response.text();
        if (text.length > MAX_M3U8) {
          return new Response("Liste çok büyük.", { status: 413, headers: corsHeaders });
        }
        let baseUrl = new URL(target);

        const lines = text.split('\n').map(line => {
          line = line.trim();
          if (line && !line.startsWith('#')) {
            let absoluteUrl = line;
            if (!line.startsWith('http')) {
               absoluteUrl = new URL(line, baseUrl).toString();
            }
            return url.origin + "/?url=" + encodeURIComponent(absoluteUrl);
          }
          if (line.startsWith('#EXT') && line.includes('URI="')) {
            return line.replace(/URI="([^"]*)"/g, (m, u) => {
              if (!u || u.startsWith('data:')) return m;
              try { return 'URI="' + url.origin + "/?url=" + encodeURIComponent(new URL(u, baseUrl).toString()) + '"'; } catch (e) { return m; }
            });
          }
          return line;
        });

        const newHeaders = new Headers(response.headers);
        Object.entries(corsHeaders).forEach(([key, value]) => newHeaders.set(key, value));
        newHeaders.set("Content-Type", "application/vnd.apple.mpegurl");
        newHeaders.delete("Content-Length");

        return new Response(lines.join('\n'), { status: response.status, headers: newHeaders });
      }

      // Ses parçaları (segmentler) / okuma modu sayfası: akıtılarak gönderilir
      const newResponse = new Response(response.body, response);
      Object.entries(corsHeaders).forEach(([key, value]) => {
        newResponse.headers.set(key, value);
      });

      return newResponse;
    } catch (err) {
      return new Response("Proxy hatası: " + err.message, { status: 500, headers: corsHeaders });
    }
  },
};
