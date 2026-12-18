export interface SampleDocSeed {
  title: string;
  sourceType: 'sample';
  content: string;
}

export const SAMPLE_DOCUMENTS: SampleDocSeed[] = [
  {
    title: 'Northstar Distributed Storage Architecture.md',
    sourceType: 'sample',
    content: `# Northstar Distributed Storage Architecture

## 1. Overview & Storage Engine
NorthstarDB is a distributed, log-structured merge-tree (LSM) storage engine designed for low-latency multi-region workloads. Every write operation is appended to an immutable Write-Ahead Log (WAL) synced with fsync before entering the in-memory MemTable.

When a MemTable reaches 64 MB, it is frozen and flushed asynchronously to Level-0 SSTables on NVMe SSDs. Background compaction merges overlapping key ranges across Levels 1 through 6 to bound read amplification and reclaim tombstoned records.

## 2. Consensus & Replication
Metadata shards and partition placements are coordinated via Raft consensus groups of 3 or 5 nodes. Each Raft group maintains a 150 ms heartbeat interval and a randomized election timeout between 600 ms and 1,200 ms to avoid split votes across availability zones.

Client writes support two durability modes:
- Quorum Sync (default): Acknowledges after a majority of replicas persist the WAL entry.
- Local Async: Acknowledges immediately on the primary leader and ships logs asynchronously, reducing p99 write latency from 14 ms to 2.1 ms at the risk of losing recent acknowledged writes during leader failure.

## 3. Caching & Read Path
Read requests consult the Block Cache (LRU, 40% of node RAM) first, followed by per-SSTable Bloom filters configured at 10 bits per key (approximately 1% false-positive rate). If a key passes the Bloom filter, NorthstarDB binary-searches the SSTable index block and reads only the target 16 KB data block.`,
  },
  {
    title: 'Acme Engineering Security & Incident Runbook.md',
    sourceType: 'sample',
    content: `# Acme Engineering Security & Incident Runbook

## 1. Authentication & Secret Rotation
All internal microservices authenticate using short-lived mTLS certificates issued by the Vault PKI with a maximum TTL of 12 hours. Long-lived static API keys are prohibited in production Kubernetes clusters.

Database credentials rotate automatically every 7 days. Service pods receive updated secrets via the sidecar injector without requiring a full deployment rollout.

## 2. Severity Classification
- SEV-1 (Critical): Complete outage of customer-facing APIs, active data breach, or irreversible data corruption. Initial response SLA is 10 minutes; status page updates are required every 30 minutes.
- SEV-2 (High): Degraded performance exceeding 2x baseline p99 latency, partial regional failover, or failure of a non-redundant background pipeline. Initial response SLA is 30 minutes.
- SEV-3 (Moderate): Isolated bug affecting less than 5% of tenants with a documented workaround. Triaged during normal business hours.

## 3. Post-Incident Review Policy
Every SEV-1 and SEV-2 incident requires a blameless post-mortem published within 48 hours of resolution. The review must include a precise UTC timeline, root cause analysis using the 5-Whys method, detection gap evaluation, and tracked remediation tickets with named owners and target dates.`,
  },
  {
    title: 'Retrieval-Augmented Generation Pipeline Spec.md',
    sourceType: 'sample',
    content: `# Retrieval-Augmented Generation Pipeline Specification

## 1. Ingestion & Chunking Strategy
Documents entering the knowledge pipeline are normalized to UTF-8 Markdown or plain text. Recursive character splitting divides documents along paragraph boundaries first, then sentence boundaries, preserving semantic coherence.

Recommended defaults for technical documentation:
- Chunk Size: 800 characters (roughly 150 to 200 tokens)
- Chunk Overlap: 150 characters (prevents context fragmentation across chunk boundaries)

## 2. Vector Embeddings & Similarity Search
Each chunk is converted into a dense semantic vector using the Gemini Embedding 2 model. Incoming user queries are embedded with the exact same model to project queries and passages into a shared vector space.

Retrieval computes the cosine similarity between the normalized query vector and all indexed chunk vectors:
cosine(A, B) = dot(A, B) / (||A|| * ||B||)

Results below the minimum similarity threshold (default 0.35) are filtered out to avoid injecting unrelated noise into the model context window.

## 3. Grounded Synthesis & Citation Formatting
Retrieved chunks are ordered by descending similarity and injected into the prompt with explicit numeric markers ([1], [2], ...). The generator model is instructed to synthesize an accurate answer grounded strictly in the provided passages, cite claims inline using [n] markers, and explicitly state when the knowledge base lacks sufficient evidence.`,
  },
];
