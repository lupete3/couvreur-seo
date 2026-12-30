import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const GEMINI_MODEL = 'gemini-helium';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
});

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function getAiErrorStatus(error: unknown): {status: number; message: string} {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('401')) {
    return {
      status: 403,
      message: 'Clé API Gemini invalide ou absente. Vérifiez Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Quota Gemini temporairement atteint. Réessayez dans un instant.',
    };
  }
  return {
    status: 502,
    message: 'Impossible de générer le texte pour le moment. Réessayez.',
  };
}

const app = express();
app.use(express.json({limit: '100kb'}));

app.post('/api/ai/reply-review', async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({error: 'Service IA non configuré (GEMINI_API_KEY manquante dans Settings > Secrets).'});
    return;
  }

  const companyName = sanitizeText(req.body?.companyName, 120);
  const city = sanitizeText(req.body?.city, 80);
  const services = sanitizeText(req.body?.services, 200);
  const authorName = sanitizeText(req.body?.authorName, 80) || 'Client';
  const reviewText = sanitizeText(req.body?.reviewText, 1200);
  const ratingRaw = Number(req.body?.rating);
  const rating = Number.isFinite(ratingRaw) ? Math.min(5, Math.max(1, Math.round(ratingRaw))) : 5;
  const toneRaw = sanitizeText(req.body?.tone, 30);
  const toneMap: Record<string, string> = {
    professionnel: 'professionnel, clair et rassurant',
    chaleureux: 'chaleureux, proche et authentique comme un artisan de quartier',
    diplomate: 'calme, factuel, poli et orienté résolution hors ligne sans jamais être défensif',
  };
  const toneInstruction = toneMap[toneRaw] || toneMap.professionnel;

  if (!companyName) {
    res.status(400).json({error: 'Le nom de l’entreprise est requis.'});
    return;
  }

  try {
    const prompt = [
      `Rédige une réponse prête à publier sur Google Maps pour l'entreprise de couverture "${companyName}"${city ? ` basée à ${city}` : ''}.`,
      services ? `Spécialités : ${services}.` : '',
      `Avis reçu de ${authorName} (${rating}/5 étoiles) : "${reviewText || 'Aucun commentaire écrit, uniquement une note.'}"`,
      `Ton souhaité : ${toneInstruction}.`,
      'Contraintes : 3 à 5 phrases naturelles en français, sans emojis excessifs (0 à 1 max), sans formule robotique, intègre discrètement un mot-clé métier local pertinent (ex: toiture, couverture, zinguerie + ville) si naturel. Si la note est ≤ 3, invite poliment le client à appeler ou écrire directement pour trouver une solution.',
      'Retourne uniquement le texte final de la réponse, sans guillemets ni préambule.',
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'Tu es un expert en référencement local SEO et e-réputation pour les artisans couvreurs en France. Tu écris en français impeccable, concis et crédible.',
      input: prompt,
      generation_config: {thinking_level: 'low'},
      store: false,
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      res.status(502).json({error: 'Réponse vide du modèle. Veuillez réessayer.'});
      return;
    }

    res.json({reply: text});
  } catch (error) {
    console.error('Error in /api/ai/reply-review:', error);
    const err = getAiErrorStatus(error);
    res.status(err.status).json({error: err.message});
  }
});

app.post('/api/ai/generate-post', async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({error: 'Service IA non configuré (GEMINI_API_KEY manquante dans Settings > Secrets).'});
    return;
  }

  const companyName = sanitizeText(req.body?.companyName, 120);
  const city = sanitizeText(req.body?.city, 80);
  const departments = sanitizeText(req.body?.departments, 160);
  const theme = sanitizeText(req.body?.theme, 160);
  const ctaType = sanitizeText(req.body?.ctaType, 40) || 'Appeler';

  if (!companyName || !theme) {
    res.status(400).json({error: 'Nom de l’entreprise et thème requis.'});
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'Tu es un consultant SEO local spécialisé dans les entreprises de couverture-zinguerie en France. Tu rédiges des Google Posts orientés appels et devis.',
      input: [
        `Crée un Google Post pour l'entreprise "${companyName}"${city ? ` à ${city}` : ''}${departments ? ` (zone : ${departments})` : ''}.`,
        `Sujet du post : ${theme}.`,
        `Bouton d'action Google prévu : ${ctaType}.`,
        'Exigences : titre accrocheur (max 70 caractères), texte de 80 à 130 mots clair et crédible sans superlatifs abusifs ni promesses mensongères, mentionnant la ville/zone et une invitation concrète à contacter l’artisan. Zéro emoji.',
      ].join('\n'),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: {type: 'string', description: 'Titre court du post (max 70 caractères).'},
            body: {type: 'string', description: 'Contenu du Google Post en français.'},
            recommendedCta: {type: 'string', description: 'Bouton CTA conseillé (ex: Appeler, En savoir plus).'},
          },
          required: ['title', 'body', 'recommendedCta'],
        },
      },
      generation_config: {thinking_level: 'low'},
      store: false,
    });

    const rawJson = interaction.output_text?.trim() || '{}';
    const parsed = JSON.parse(rawJson) as {title?: string; body?: string; recommendedCta?: string};
    res.json({
      title: sanitizeText(parsed.title, 120),
      body: sanitizeText(parsed.body, 1500),
      recommendedCta: sanitizeText(parsed.recommendedCta, 40) || ctaType,
    });
  } catch (error) {
    console.error('Error in /api/ai/generate-post:', error);
    const err = getAiErrorStatus(error);
    res.status(err.status).json({error: err.message});
  }
});

app.post('/api/ai/audit-advice', async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({error: 'Service IA non configuré (GEMINI_API_KEY manquante dans Settings > Secrets).'});
    return;
  }

  const companyName = sanitizeText(req.body?.companyName, 120);
  const city = sanitizeText(req.body?.city, 80);
  const services = sanitizeText(req.body?.services, 200);
  const missingItemsRaw = Array.isArray(req.body?.missingItems) ? req.body.missingItems : [];
  const missingItems = missingItemsRaw
    .slice(0, 15)
    .map((x: unknown) => sanitizeText(x, 120))
    .filter(Boolean);

  if (!companyName || missingItems.length === 0) {
    res.status(400).json({error: 'Indiquez le client et au moins un point d’audit à améliorer.'});
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'Tu es un consultant SEO local français spécialisé dans les couvreurs. Tu transformes une liste de points d’audit manquants en un plan d’action priorisé, pragmatique et actionnable.',
      input: [
        `Client : "${companyName}"${city ? ` à ${city}` : ''}.`,
        services ? `Prestations : ${services}.` : '',
        `Points d'audit non validés :\n- ${missingItems.join('\n- ')}`,
        'Propose exactement 4 actions prioritaires par ordre d’impact SEO local et conversion téléphonique. Reste concret et concis.',
      ]
        .filter(Boolean)
        .join('\n'),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            actions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  priority: {type: 'string', description: 'Priorité (Haute ou Moyenne).'},
                  title: {type: 'string', description: 'Intitulé court de l’action.'},
                  explanation: {type: 'string', description: 'Explication concrète en 1-2 phrases.'},
                },
                required: ['priority', 'title', 'explanation'],
              },
            },
          },
          required: ['actions'],
        },
      },
      generation_config: {thinking_level: 'low'},
      store: false,
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
      actions?: Array<{priority?: string; title?: string; explanation?: string}>;
    };
    res.json({
      actions: Array.isArray(parsed.actions)
        ? parsed.actions.slice(0, 5).map((a) => ({
            priority: sanitizeText(a.priority, 20) || 'Haute',
            title: sanitizeText(a.title, 120),
            explanation: sanitizeText(a.explanation, 360),
          }))
        : [],
    });
  } catch (error) {
    console.error('Error in /api/ai/audit-advice:', error);
    const err = getAiErrorStatus(error);
    res.status(err.status).json({error: err.message});
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ToitLocal server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
