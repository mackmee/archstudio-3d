import { NextRequest, NextResponse } from 'next/server';
import dns from 'node:dns';
import https from 'node:https';
import { URL } from 'node:url';

// Prioritize IPv4 resolution to prevent macOS IPv6 fetch / undici network drops
try {
  dns.setDefaultResultOrder('ipv4first');
} catch (e) {
  console.warn('Could not set dns default result order:', e);
}

interface HttpsResponse {
  statusCode: number;
  statusMessage: string;
  data: string;
}

interface BinaryHttpsResponse {
  statusCode: number;
  contentType: string;
  buffer: Buffer;
}

/**
 * Reliable Node https.request helper with family: 4 and custom timeout
 */
function postHttpsRequest(
  urlString: string,
  payload: unknown,
  apiKey: string,
  timeoutMs = 75000
): Promise<HttpsResponse> {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(urlString);
    const postData = JSON.stringify(payload);

    const options: https.RequestOptions = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || 443,
      path: parsedUrl.pathname + parsedUrl.search,
      method: 'POST',
      family: 4, // Strictly IPv4
      timeout: timeoutMs,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
        'User-Agent': 'ArchStudio-3D/1.0',
        'x-goog-api-key': apiKey,
      },
    };

    const req = https.request(options, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode || 200,
          statusMessage: res.statusMessage || '',
          data: body,
        });
      });
    });

    req.on('timeout', () => {
      req.destroy();
      const err = new Error(`Request timed out after ${timeoutMs / 1000}s`);
      (err as unknown as { code: string }).code = 'ETIMEDOUT';
      reject(err);
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.write(postData);
    req.end();
  });
}

/**
 * Reliable IPv4-first binary HTTPS GET with redirect support and timeout
 */
function fetchBinaryHttps(
  urlString: string,
  timeoutMs = 30000,
  redirectsLeft = 4
): Promise<BinaryHttpsResponse> {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(urlString);

    const options: https.RequestOptions = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || 443,
      path: parsedUrl.pathname + parsedUrl.search,
      method: 'GET',
      family: 4,
      timeout: timeoutMs,
      headers: {
        'User-Agent': 'ArchStudio-3D/1.0',
        Accept: 'image/jpeg,image/png,image/webp,image/*;q=0.8',
      },
    };

    const req = https.request(options, (res) => {
      const status = res.statusCode || 200;
      const location = res.headers.location;

      if (
        (status === 301 || status === 302 || status === 307 || status === 308) &&
        location &&
        redirectsLeft > 0
      ) {
        res.resume();
        const nextUrl = new URL(location, urlString).toString();
        fetchBinaryHttps(nextUrl, timeoutMs, redirectsLeft - 1)
          .then(resolve)
          .catch(reject);
        return;
      }

      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer | string) => {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      });
      res.on('end', () => {
        const contentType = (res.headers['content-type'] || 'image/jpeg')
          .split(';')[0]
          .trim()
          .toLowerCase();
        resolve({
          statusCode: status,
          contentType,
          buffer: Buffer.concat(chunks),
        });
      });
    });

    req.on('timeout', () => {
      req.destroy();
      const err = new Error(`Image fetch timed out after ${timeoutMs / 1000}s`);
      (err as unknown as { code: string }).code = 'ETIMEDOUT';
      reject(err);
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.end();
  });
}

type StylePresetKey = 'warm_minimalism' | 'dubai_luxury' | 'scandi_bright' | 'modern_loft';
type LightingMoodKey = 'day' | 'sunset' | 'night';

const STYLE_DIRECTIONS: Record<StylePresetKey, string> = {
  warm_minimalism:
    'Warm Minimalism (Architectural Digest luxury residential style): soft warm cream/greige limewash plaster walls, natural brushed light Scandinavian oak wide-plank parquet flooring with realistic wood grain reflections, tactile ivory bouclé and oatmeal linen upholstery, warm travertine stone surfaces, subtle matte walnut accents, minimalist sculptural ceramics, and serene organic elegance.',
  dubai_luxury:
    'Dubai Ultra-Luxury Contemporary Classic: honed Roman travertine and polished Calacatta marble floors with crisp realistic reflections, subtle fluted walnut wood-slat and Venetian plaster accent walls, brushed champagne-gold/brass trim details, plush ivory and taupe velvet/bouclé seating, designer architectural halo chandeliers, and opulent 5-star penthouse refinement.',
  scandi_bright:
    'Scandi Bright Nordic Minimalism: crisp alabaster matte white walls, pale natural birch and light oak flooring, airy bright sheer white linen curtains softly diffusing daylight, tactile cream woven wool rugs, light oak furniture with soft rounded edges, lush green indoor Monstera/olive plants, and effortless sunlit Scandinavian clarity.',
  modern_loft:
    'Modern Dark Architectural Loft: refined architectural warm grey microcement/plaster and subtle textured brick accent surfaces, rich smoked dark walnut herringbone parquet flooring, charcoal matte architectural trim, cognac leather and charcoal bouclé upholstery, dramatic museum-grade warm accent pools of light, and moody contemporary sophistication.',
};

const LIGHTING_DIRECTIONS: Record<LightingMoodKey, string> = {
  day:
    'Bright crisp natural midday sunlight streaming naturally through the windows, casting soft realistic floor shadows and airy global illumination across the room, with a clear blue sky and sunlit green outdoor trees/garden visible outside every window.',
  sunset:
    'Golden Hour sunset lighting: warm low-angle amber-gold sunlight pouring diagonally through the windows, casting long romantic architectural light beams across the floor and walls, balanced by soft 3000K recessed ceiling cove lighting and warm glowing chandelier/lamps, with a glowing warm sunset sky and lush garden visible outside the windows.',
  night:
    'Cozy luxury evening/night ambiance: deep twilight midnight-blue sky and subtly illuminated outdoor garden visible through the windows, while the interior glows warmly with 3000K recessed ceiling LED coves, modern architectural warm halo chandeliers, glowing bedside/floor lamps, and rich inviting shadow contrast.',
};

const STYLE_SHORT_TAGS: Record<StylePresetKey, string> = {
  warm_minimalism: 'warm minimalism, cream limewash walls, light oak parquet, ivory boucle furniture, travertine',
  dubai_luxury: 'Dubai ultra-luxury interior, Roman travertine marble floor, walnut fluted slats, brushed brass trim, warm gold glow',
  scandi_bright: 'bright Scandinavian interior, crisp matte white walls, pale oak wood floor, sheer linen curtains, airy plants',
  modern_loft: 'modern dark luxury loft, architectural grey plaster, smoked dark walnut herringbone parquet, warm accent lighting',
};

const LIGHTING_SHORT_TAGS: Record<LightingMoodKey, string> = {
  day: 'crisp bright midday sunlight through windows, blue sky and garden outside, soft natural shadows',
  sunset: 'warm golden hour amber sunset light beams through windows, glowing 3000K recessed ceiling LED coves',
  night: 'cozy luxury night lighting, glowing 3000K ceiling halo chandelier and recessed LED coves, twilight blue sky outside windows',
};

function buildArchVizPrompt(
  stylePreset: StylePresetKey,
  lightingMood: LightingMoodKey,
  roomName?: string
): string {
  const styleDesc = STYLE_DIRECTIONS[stylePreset] || STYLE_DIRECTIONS.warm_minimalism;
  const lightingDesc = LIGHTING_DIRECTIONS[lightingMood] || LIGHTING_DIRECTIONS.sunset;
  const roomContext = roomName
    ? `This interior view shows the "${roomName}" room.`
    : 'This image shows an architectural 3D interior / dollhouse view of a residence.';

  return `You are a world-renowned architectural visualization artist using V-Ray and Corona Renderer for Architectural Digest.

TASK:
Transform the attached 3D CAD viewport screenshot into an ultra-photorealistic architectural interior photograph while STRICTLY preserving the exact geometry and layout of the input image.

STRICT GEOMETRY & CAMERA LOCK (NON-NEGOTIABLE):
1. Treat the input 3D screenshot as an exact architectural camera and geometry blueprint.
2. DO NOT move, add, resize, or remove any walls, corners, doorways, door swings, window openings, ceiling heights, or floor boundaries.
3. DO NOT change the camera position, perspective angle, focal length, or framing.
4. Keep ALL major furniture pieces (sofas, beds, dining tables, kitchen cabinets, rugs, TVs, lamps, plants) in their EXACT existing locations and orientations—only upgrade their visual materials, tailoring, realism, and fine natural details.
5. Do NOT render any UI text, floating labels, watermarks, or logos.

ROOM CONTEXT:
${roomContext}

INTERIOR DESIGN STYLE:
${styleDesc}

LIGHTING & ATMOSPHERE:
${lightingDesc}

PHOTOREALISTIC UPGRADE DETAILS (V-RAY / CORONA REALISM):
- Replace flat 3D textures with physically accurate photorealistic PBR materials: realistic wood grain and subtle specular sheen on floors, micro-textured plaster/paint on walls, soft woven wool/jute rug fibers, natural fabric creases on upholstery and bedding, and crisp baseboard/door-casing joinery.
- Add natural soft flowing sheer and linen curtains neatly framing existing windows without blocking their geometry.
- Render realistic clear architectural window glass with subtle reflections and a natural outdoor garden/trees/sky view matching the chosen time of day.
- Enhance ceiling light fixtures, recessed 3000K perimeter LED coves, kitchen under-cabinet LED strips, and table/floor lamps with realistic soft warm glow and global illumination bounce.
- Upgrade plants into lush, organic, photorealistic indoor greenery with natural leaf translucency.
- Shot on a 24mm tilt-shift architectural lens with straight vertical lines, balanced dynamic range, natural ambient occlusion in wall-to-floor and furniture corners, and magazine-grade editorial photography realism.`;
}

interface GeminiCandidatePart {
  text?: string;
  inlineData?: {
    mimeType?: string;
    data?: string;
  };
  inline_data?: {
    mime_type?: string;
    data?: string;
  };
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: GeminiCandidatePart[];
    };
    finishReason?: string;
  }>;
  error?: {
    message?: string;
  };
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error: 'GEMINI_API_KEY is missing in server environment (.env.local)',
        },
        { status: 500 }
      );
    }

    const body = await req.json();
    const {
      imageBase64,
      stylePreset = 'warm_minimalism',
      lightingMood = 'sunset',
      roomName = '',
      language = 'uz',
    } = body as {
      imageBase64?: string;
      stylePreset?: StylePresetKey;
      lightingMood?: LightingMoodKey;
      roomName?: string;
      language?: 'uz' | 'ru';
    };

    if (!imageBase64) {
      return NextResponse.json(
        { error: 'imageBase64 parameter is required' },
        { status: 400 }
      );
    }

    // Detect mime type from data URL if present
    const mimeMatch = imageBase64.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');

    const promptText = buildArchVizPrompt(stylePreset, lightingMood, roomName);

    // Active 2026 Gemini native image-capable models in priority order
    const candidateModels = [
      'gemini-2.5-flash-image',
      'gemini-3.1-flash-image-preview',
      'gemini-3-pro-image-preview',
    ];

    const payload = {
      contents: [
        {
          parts: [
            { text: promptText },
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseModalities: ['IMAGE', 'TEXT'],
        temperature: 0.35,
      },
    };

    interface AttemptRecord {
      model: string;
      status: number;
      message?: string;
    }
    const attempts: AttemptRecord[] = [];

    let generatedImageDataUrl: string | null = null;
    let usedModel: string | null = null;
    let renderEngine: 'gemini-native' | 'flux-vision-fallback' = 'gemini-native';
    let notesText = '';
    let lastStatusCode = 503;
    let lastErrDetails = '';

    const extractImageFromResponse = (rawBody: string): { dataUrl: string | null; text: string } => {
      try {
        const parsed = JSON.parse(rawBody) as GeminiResponse;
        const parts = parsed.candidates?.[0]?.content?.parts || [];
        let foundDataUrl: string | null = null;
        let foundText = '';

        for (const part of parts) {
          if (part.text) {
            foundText += (foundText ? '\n' : '') + part.text;
          }
          const inline = part.inlineData || part.inline_data;
          if (inline?.data) {
            const outMime =
              ('mimeType' in inline && inline.mimeType) ||
              ('mime_type' in inline && inline.mime_type) ||
              'image/png';
            foundDataUrl = `data:${outMime};base64,${inline.data}`;
          }
        }
        return { dataUrl: foundDataUrl, text: foundText };
      } catch {
        return { dataUrl: null, text: '' };
      }
    };

    // =========================================================================
    // PHASE 1: Try Active Native Gemini Image-Generation Models
    // =========================================================================
    for (const model of candidateModels) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

      try {
        const res = await postHttpsRequest(endpoint, payload, apiKey, 75000);
        attempts.push({ model, status: res.statusCode });

        if (res.statusCode === 404) {
          lastErrDetails = res.data;
          lastStatusCode = res.statusCode;
          console.warn(`[Gemini Photoreal Render] ${model} returned 404, trying next model...`);
          continue;
        }

        // 503 (overloaded) or 429 (rate limit / quota): wait 1500ms and retry once
        if (res.statusCode === 503 || res.statusCode === 429) {
          // If Google explicitly says limit: 0 (free-tier quota 0), skip retry wait to move faster
          const isZeroQuota = res.statusCode === 429 && res.data.includes('limit: 0');
          if (!isZeroQuota) {
            console.warn(
              `[Gemini Photoreal Render] ${model} returned ${res.statusCode}. Waiting 1500ms before retry...`
            );
            await new Promise((r) => setTimeout(r, 1500));

            try {
              const retryRes = await postHttpsRequest(endpoint, payload, apiKey, 75000);
              attempts.push({ model: `${model} (retry)`, status: retryRes.statusCode });

              if (retryRes.statusCode < 400) {
                const extracted = extractImageFromResponse(retryRes.data);
                if (extracted.dataUrl) {
                  generatedImageDataUrl = extracted.dataUrl;
                  notesText = extracted.text;
                  usedModel = model;
                  renderEngine = 'gemini-native';
                  break;
                }
                lastErrDetails = 'Model returned text without an image payload.';
                continue;
              } else {
                lastErrDetails = retryRes.data;
                lastStatusCode = retryRes.statusCode;
                continue;
              }
            } catch (retryErr: unknown) {
              const errText = retryErr instanceof Error ? retryErr.message : String(retryErr);
              attempts.push({ model: `${model} (retry error)`, status: 500, message: errText });
              continue;
            }
          } else {
            lastErrDetails = res.data;
            lastStatusCode = res.statusCode;
            console.warn(
              `[Gemini Photoreal Render] ${model} free-tier quota is 0 (429), moving to next...`
            );
            continue;
          }
        }

        if (res.statusCode < 400) {
          const extracted = extractImageFromResponse(res.data);
          if (extracted.dataUrl) {
            generatedImageDataUrl = extracted.dataUrl;
            notesText = extracted.text;
            usedModel = model;
            renderEngine = 'gemini-native';
            break;
          }
          lastErrDetails = 'Model succeeded but returned no generated image.';
          continue;
        } else {
          lastErrDetails = res.data;
          lastStatusCode = res.statusCode;
          continue;
        }
      } catch (err: unknown) {
        const errText = err instanceof Error ? err.message : String(err);
        lastErrDetails = errText;
        attempts.push({ model, status: 500, message: errText });
        console.error(`[Gemini Photoreal Render] HTTPS request failed for ${model}:`, errText);
        continue;
      }
    }

    // =========================================================================
    // PHASE 2: Automatic 2-Step Free-Tier Fallback (Gemini Vision -> Flux)
    // Triggered when native Gemini image models return 429 (quota 0), 404, or fail
    // =========================================================================
    if (!generatedImageDataUrl) {
      console.warn(
        '[Gemini Photoreal Render] Native image models unavailable. Activating 2-Step Free-Tier Fallback (Gemini Vision + Flux)...'
      );

      // Step A: Describe exact 3D room layout & camera angle with free-tier Gemini Vision
      const visionPrompt = `Analyze this 3D architectural screenshot and write ONE concise, ultra-specific photorealistic V-Ray / Corona architectural photography prompt in English (60 to 85 words max, single paragraph, no quotes, no markdown).
Strictly describe:
1. Exact camera angle (interior eye-level corner view OR elevated 3D architectural cutaway dollhouse view).
2. Exact room type (${roomName || 'modern residential interior'}), wall layout, doors, and window positions visible in the frame.
3. Exact furniture pieces and their relative positions visible in the frame (sofa, rug, coffee table, bed, nightstands, dining table, kitchen cabinets, plants, lamps).
4. Merge seamlessly with this target design style: ${STYLE_SHORT_TAGS[stylePreset] || STYLE_SHORT_TAGS.warm_minimalism}.
5. Merge with this lighting: ${LIGHTING_SHORT_TAGS[lightingMood] || LIGHTING_SHORT_TAGS.sunset}.
6. End with: photorealistic V-Ray Corona ArchViz photography, 24mm architectural lens, natural reflections, ultra-detailed fabrics and wood grain, magazine editorial quality.`;

      const visionPayload = {
        contents: [
          {
            parts: [
              { text: visionPrompt },
              {
                inlineData: {
                  mimeType,
                  data: cleanBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.25,
          maxOutputTokens: 220,
        },
      };

      const visionModels = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];
      let fluxPrompt = '';

      for (const vModel of visionModels) {
        try {
          const vEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${vModel}:generateContent`;
          const vRes = await postHttpsRequest(vEndpoint, visionPayload, apiKey, 25000);
          attempts.push({ model: `${vModel} (vision-desc)`, status: vRes.statusCode });

          if (vRes.statusCode < 400) {
            const parsed = JSON.parse(vRes.data) as GeminiResponse;
            const rawText = (parsed.candidates?.[0]?.content?.parts || [])
              .map((p) => p.text || '')
              .join(' ')
              .replace(/[\r\n]+/g, ' ')
              .replace(/["`*#]/g, '')
              .replace(/\s+/g, ' ')
              .trim();

            if (rawText.length > 25) {
              fluxPrompt = rawText.slice(0, 620);
              notesText = fluxPrompt;
              break;
            }
          }
        } catch (vErr: unknown) {
          const msg = vErr instanceof Error ? vErr.message : String(vErr);
          attempts.push({ model: `${vModel} (vision-desc)`, status: 500, message: msg });
        }
      }

      // Guarantee a rich prompt even if vision-to-text hit a brief timeout
      if (!fluxPrompt) {
        fluxPrompt = `Photorealistic V-Ray Corona architectural interior photograph of a luxury ${
          roomName || 'living room'
        }, ${STYLE_SHORT_TAGS[stylePreset] || STYLE_SHORT_TAGS.warm_minimalism}, ${
          LIGHTING_SHORT_TAGS[lightingMood] || LIGHTING_SHORT_TAGS.sunset
        }, soft flowing linen curtains on windows, tactile woven rug, realistic wood grain and stone reflections, lush indoor plants, 24mm architectural lens, Architectural Digest quality`;
      }

      // Step B: Generate photorealistic image via Pollinations Flux
      const pollinationsUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
        fluxPrompt
      )}?width=1280&height=768&model=flux&nologo=true`;

      try {
        const imgRes = await fetchBinaryHttps(pollinationsUrl, 30000);
        attempts.push({ model: 'pollinations-flux', status: imgRes.statusCode });

        if (
          imgRes.statusCode < 400 &&
          imgRes.contentType.startsWith('image/') &&
          imgRes.buffer.length > 4000
        ) {
          const outMime =
            imgRes.contentType === 'image/png' || imgRes.contentType === 'image/webp'
              ? imgRes.contentType
              : 'image/jpeg';
          generatedImageDataUrl = `data:${outMime};base64,${imgRes.buffer.toString('base64')}`;
          usedModel = 'gemini-2.5-flash + flux';
          renderEngine = 'flux-vision-fallback';
        } else {
          lastErrDetails = `Pollinations Flux returned HTTP ${imgRes.statusCode} (${imgRes.contentType})`;
          lastStatusCode = imgRes.statusCode >= 400 ? imgRes.statusCode : 503;
        }
      } catch (fluxErr: unknown) {
        const errText = fluxErr instanceof Error ? fluxErr.message : String(fluxErr);
        attempts.push({ model: 'pollinations-flux', status: 500, message: errText });
        lastErrDetails = errText;
        console.error('[Gemini Photoreal Render] Pollinations Flux fallback failed:', errText);
      }
    }

    // =========================================================================
    // Clear Error Diagnostics if Both Native & Free Fallback Fail
    // =========================================================================
    if (!generatedImageDataUrl) {
      const summaryAttempts = attempts.map((a) => `${a.model} (${a.status})`).join(', ');
      const isRu = language === 'ru';
      const errorMsg = isRu
        ? `Бесплатный ключ Google AI Studio требует включения Billing для нативной генерации фото Gemini, а резервный Flux-сервер сейчас временно занят (${summaryAttempts}). Повторите попытку через пару секунд или активируйте Billing в Google AI Studio.`
        : `Google AI Studio bepul API kaliti bilan Gemini foto-generatsiyasi uchun Billing yoqilgan bo‘lishi kerak, zaxira Flux serveri esa vaqtincha band (${summaryAttempts}). Bir necha soniyadan so‘ng qayta urinib ko‘ring yoki Google AI Studio’da Billing’ni yoqing.`;

      return NextResponse.json(
        {
          success: false,
          error: errorMsg,
          attempts,
          details: lastErrDetails.slice(0, 400),
        },
        { status: lastStatusCode >= 400 ? lastStatusCode : 503 }
      );
    }

    return NextResponse.json({
      success: true,
      imageDataUrl: generatedImageDataUrl,
      usedModel,
      renderEngine,
      notes: notesText,
      attempts,
    });
  } catch (err: unknown) {
    console.error('[Gemini Photoreal Render] Unexpected error:', err);
    const msg = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json(
      { success: false, error: msg },
      { status: 500 }
    );
  }
}
