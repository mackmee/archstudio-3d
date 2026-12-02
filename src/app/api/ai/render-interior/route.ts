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

/**
 * Reliable Node https.request helper with family: 4 and generous timeout for image generation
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

interface GeminiImageResponse {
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

    // Gemini native image-generation fallback chain in exact priority order
    const candidateModels = [
      'gemini-2.5-flash-image',
      'gemini-2.0-flash-exp-image-generation',
      'gemini-2.5-flash-preview-image-generation',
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
    let notesText = '';
    let lastStatusCode = 503;
    let lastErrDetails = '';

    const extractImageFromResponse = (rawBody: string): { dataUrl: string | null; text: string } => {
      try {
        const parsed = JSON.parse(rawBody) as GeminiImageResponse;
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

        // 503 (overloaded) or 429 (rate limit): wait 1500ms and retry once
        if (res.statusCode === 503 || res.statusCode === 429) {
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
                break;
              }
              lastErrDetails = 'Model returned text without an image payload.';
              console.warn(`[Gemini Photoreal Render] ${model} retry returned no image part, trying next...`);
              continue;
            } else {
              lastErrDetails = retryRes.data;
              lastStatusCode = retryRes.statusCode;
              console.warn(
                `[Gemini Photoreal Render] ${model} retry returned ${retryRes.statusCode}, trying next...`
              );
              continue;
            }
          } catch (retryErr: unknown) {
            const errText = retryErr instanceof Error ? retryErr.message : String(retryErr);
            attempts.push({ model: `${model} (retry error)`, status: 500, message: errText });
            console.warn(`[Gemini Photoreal Render] ${model} retry network error:`, errText);
            continue;
          }
        }

        if (res.statusCode < 400) {
          const extracted = extractImageFromResponse(res.data);
          if (extracted.dataUrl) {
            generatedImageDataUrl = extracted.dataUrl;
            notesText = extracted.text;
            usedModel = model;
            break;
          }
          lastErrDetails = 'Model succeeded but returned no generated image.';
          console.warn(`[Gemini Photoreal Render] ${model} returned no image part, trying next...`);
          continue;
        } else {
          lastErrDetails = res.data;
          lastStatusCode = res.statusCode;
          console.warn(`[Gemini Photoreal Render] ${model} returned ${res.statusCode}, trying next...`);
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

    if (!generatedImageDataUrl) {
      const summaryAttempts = attempts.map((a) => `${a.model} (${a.status})`).join(', ');
      const isRu = language === 'ru';
      const errorMsg = isRu
        ? `Серверы Gemini Image временно перегружены или недоступны: ${summaryAttempts}. Повторите попытку через несколько секунд.`
        : `Gemini Foto-Render serverlari vaqtincha band yoki kvota tugagan: ${summaryAttempts}. Birozdan so‘ng qayta urinib ko‘ring.`;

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
