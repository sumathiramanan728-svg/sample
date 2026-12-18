import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { formatGeminiError, ragStore } from './server/ragEngine.ts';

const PORT = 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/documents', (_req, res) => {
    try {
      const documents = ragStore.getDocumentSummaries();
      res.json({ documents });
    } catch (err) {
      res.status(500).json({ error: formatGeminiError(err) });
    }
  });

  app.get('/api/chunks', (req, res) => {
    try {
      const documentId =
        typeof req.query.documentId === 'string' && req.query.documentId.length > 0
          ? req.query.documentId
          : undefined;
      const chunks = ragStore.getChunkPreviews(documentId);
      res.json({ chunks });
    } catch (err) {
      res.status(500).json({ error: formatGeminiError(err) });
    }
  });

  app.post('/api/documents', async (req, res) => {
    try {
      const { title, sourceType, text, pdfBase64, chunkSize, chunkOverlap } = req.body ?? {};
      if (!title || typeof title !== 'string') {
        res.status(400).json({ error: 'Document title is required.' });
        return;
      }
      const allowedTypes = ['markdown', 'text', 'pdf', 'json', 'csv', 'sample'];
      const validType = allowedTypes.includes(sourceType) ? sourceType : 'text';

      const doc = await ragStore.ingestDocument({
        title,
        sourceType: validType,
        text: typeof text === 'string' ? text : undefined,
        pdfBase64: typeof pdfBase64 === 'string' ? pdfBase64 : undefined,
        chunkSize: typeof chunkSize === 'number' ? chunkSize : 800,
        chunkOverlap: typeof chunkOverlap === 'number' ? chunkOverlap : 150,
      });

      res.status(201).json({ document: doc });
    } catch (err) {
      res.status(500).json({ error: formatGeminiError(err) });
    }
  });

  app.post('/api/documents/sample', async (req, res) => {
    try {
      const chunkSize = typeof req.body?.chunkSize === 'number' ? req.body.chunkSize : 800;
      const chunkOverlap = typeof req.body?.chunkOverlap === 'number' ? req.body.chunkOverlap : 150;
      const documents = await ragStore.loadSampleCorpus(chunkSize, chunkOverlap);
      res.json({ documents });
    } catch (err) {
      res.status(500).json({ error: formatGeminiError(err) });
    }
  });

  app.post('/api/documents/index-pending', async (_req, res) => {
    try {
      const embeddedCount = await ragStore.ensureAllPendingEmbedded();
      const documents = ragStore.getDocumentSummaries();
      res.json({ embeddedCount, documents });
    } catch (err) {
      res.status(500).json({ error: formatGeminiError(err) });
    }
  });

  app.post('/api/documents/:id/reindex', async (req, res) => {
    try {
      const chunkSize = typeof req.body?.chunkSize === 'number' ? req.body.chunkSize : 800;
      const chunkOverlap = typeof req.body?.chunkOverlap === 'number' ? req.body.chunkOverlap : 150;
      const document = await ragStore.reindexDocument(req.params.id, chunkSize, chunkOverlap);
      res.json({ document });
    } catch (err) {
      res.status(500).json({ error: formatGeminiError(err) });
    }
  });

  app.delete('/api/documents/:id', (req, res) => {
    const deleted = ragStore.deleteDocument(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/search', async (req, res) => {
    try {
      const { query, topK = 8, minSimilarity = 0, documentId } = req.body ?? {};
      if (!query || typeof query !== 'string' || !query.trim()) {
        res.status(400).json({ error: 'Search query is required.' });
        return;
      }
      const result = await ragStore.retrieveRelevantChunks({
        query: query.trim(),
        topK: Math.max(1, Math.min(20, Number(topK) || 8)),
        minSimilarity: Number(minSimilarity) || 0,
        documentId: typeof documentId === 'string' && documentId ? documentId : undefined,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: formatGeminiError(err) });
    }
  });

  app.post('/api/query', async (req, res) => {
    const {
      query,
      topK = 5,
      minSimilarity = 0.25,
      thinkingLevel = 'low',
      history = [],
    } = req.body ?? {};

    if (!query || typeof query !== 'string' || !query.trim()) {
      res.status(400).json({ error: 'Query text is required.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (eventName: string, payload: unknown) => {
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    const totalStart = Date.now();

    try {
      const retrieval = await ragStore.retrieveRelevantChunks({
        query: query.trim(),
        topK: Math.max(1, Math.min(12, Number(topK) || 5)),
        minSimilarity: Math.max(0, Math.min(0.95, Number(minSimilarity) || 0.25)),
      });

      sendEvent('retrieval', {
        sources: retrieval.sources,
        retrievalMs: retrieval.retrievalMs,
        chunksScanned: retrieval.chunksScanned,
        chunksMatched: retrieval.sources.length,
      });

      const genStart = Date.now();
      const validThinking =
        thinkingLevel === 'medium' || thinkingLevel === 'high' ? thinkingLevel : 'low';

      await ragStore.streamRagAnswer({
        query: query.trim(),
        sources: retrieval.sources,
        history: Array.isArray(history) ? history : [],
        thinkingLevel: validThinking,
        onDelta: (text) => {
          sendEvent('delta', { text });
        },
      });

      sendEvent('done', {
        generationMs: Date.now() - genStart,
        totalMs: Date.now() - totalStart,
      });
      res.end();
    } catch (err) {
      sendEvent('error', { message: formatGeminiError(err) });
      res.end();
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Strata RAG server listening on http://localhost:${PORT}`);
  });
}

startServer();
